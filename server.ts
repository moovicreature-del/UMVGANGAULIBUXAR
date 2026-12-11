import express, { Request, Response, NextFunction } from "express";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "2mb" }));

// Ephemeral or environment-configured HMAC secret for Admin Bearer tokens
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

interface ClaimedAdminRecord {
  userId: string;
  salt: string;
  passwordHash: string;
}

let claimedAdmin: ClaimedAdminRecord | null = null;

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isEnvAdminConfigured(): boolean {
  return Boolean(
    process.env.ADMIN_USER_ID &&
      process.env.ADMIN_USER_ID.trim() &&
      process.env.ADMIN_PASSWORD &&
      process.env.ADMIN_PASSWORD.trim()
  );
}

function issueAdminBearerToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      role: "admin",
      exp: Date.now() + 12 * 60 * 60 * 1000,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminBearerToken(token: string): { sub: string; role: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || parsed.role !== "admin" || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return { sub: String(parsed.sub), role: "admin" };
  } catch {
    return null;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Admin authentication required." });
  }
  const token = header.slice(7).trim();
  const verified = verifyAdminBearerToken(token);
  if (!verified) {
    return res.status(401).json({ error: "Invalid or expired Admin session." });
  }
  (req as any).adminUser = verified;
  next();
}

function normalizeMobile(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

// Server-side registered mobile directory (seeded with official school helpline; managed via Admin)
const serverRegisteredMobiles = new Map<
  string,
  { id: string; fullName: string; mobile: string; role: string; isActive: boolean }
>([
  [
    "7979826534",
    {
      id: "mob-office",
      fullName: "UMV Gangauli Office / Principal",
      mobile: "7979826534",
      role: "Principal",
      isActive: true,
    },
  ],
  [
    "9876543210",
    {
      id: "mob-student-sample",
      fullName: "Aarav Kumar Singh (Sample Student)",
      mobile: "9876543210",
      role: "Student",
      isActive: true,
    },
  ],
]);

// Initialize Gemini API client lazily
let genAI: GoogleGenAI | null = null;
function getGenAI() {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      genAI = new GoogleGenAI({ apiKey });
    }
  }
  return genAI;
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Admin Auth Status (never exposes secrets)
app.get("/api/admin/auth-status", (_req, res) => {
  const envConfigured = isEnvAdminConfigured();
  const configured = envConfigured || claimedAdmin !== null;
  res.json({
    configured,
    source: envConfigured ? "env" : claimedAdmin ? "claimed" : "unconfigured",
  });
});

// One-time first-run Admin Claim (locked once claimed or when env secrets exist)
app.post("/api/admin/claim", (req, res) => {
  if (isEnvAdminConfigured() || claimedAdmin !== null) {
    return res.status(403).json({
      error: "Admin credentials are already configured. Please log in directly.",
    });
  }
  const userId = String(req.body?.userId || "").trim();
  const password = String(req.body?.password || "").trim();
  if (userId.length < 4 || userId.length > 64 || password.length < 4 || password.length > 64) {
    return res.status(400).json({
      error: "Please enter a valid User ID and Password (4 to 64 characters).",
    });
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPasswordScrypt(password, salt);
  claimedAdmin = { userId, salt, passwordHash };
  const token = issueAdminBearerToken(userId);
  return res.json({ success: true, token, userId });
});

// Admin Login (verifies env credentials first, else claimed scrypt hash)
app.post("/api/admin/login", (req, res) => {
  const userId = String(req.body?.userId || "").trim();
  const password = String(req.body?.password || "").trim();
  if (!userId || !password) {
    return res.status(400).json({ error: "User ID and Password are required." });
  }

  if (isEnvAdminConfigured()) {
    const envId = String(process.env.ADMIN_USER_ID).trim();
    const envPass = String(process.env.ADMIN_PASSWORD).trim();
    if (safeEqual(userId, envId) && safeEqual(password, envPass)) {
      const token = issueAdminBearerToken(userId);
      return res.json({ success: true, token, userId });
    }
    return res.status(401).json({ error: "Invalid Admin User ID or Password." });
  }

  if (!claimedAdmin) {
    return res.status(428).json({
      error: "Admin passcode not initialized yet. Complete first-run setup.",
    });
  }

  const candidateHash = hashPasswordScrypt(password, claimedAdmin.salt);
  if (
    safeEqual(userId, claimedAdmin.userId) &&
    safeEqual(candidateHash, claimedAdmin.passwordHash)
  ) {
    const token = issueAdminBearerToken(userId);
    return res.json({ success: true, token, userId });
  }

  return res.status(401).json({ error: "Invalid Admin User ID or Password." });
});

// Verify active Admin session
app.get("/api/admin/session", requireAdminAuth, (req, res) => {
  res.json({ authenticated: true, adminUser: (req as any).adminUser });
});

// Admin-protected Registered Mobile management
app.get("/api/admin/registered-mobiles", requireAdminAuth, (_req, res) => {
  res.json({ items: Array.from(serverRegisteredMobiles.values()) });
});

app.post("/api/admin/registered-mobiles", requireAdminAuth, (req, res) => {
  const fullName = String(req.body?.fullName || "").trim().slice(0, 100);
  const mobile = normalizeMobile(req.body?.mobile);
  const role = String(req.body?.role || "Student").trim();
  const isActive = Boolean(req.body?.isActive ?? true);
  if (fullName.length < 2 || mobile.length !== 10) {
    return res.status(400).json({ error: "Valid name and 10-digit mobile number required." });
  }
  const entry = {
    id: String(req.body?.id || `mob-${mobile}`),
    fullName,
    mobile,
    role,
    isActive,
  };
  serverRegisteredMobiles.set(mobile, entry);
  res.json({ success: true, entry });
});

app.delete("/api/admin/registered-mobiles/:mobile", requireAdminAuth, (req, res) => {
  const mobile = normalizeMobile(req.params.mobile);
  serverRegisteredMobiles.delete(mobile);
  res.json({ success: true });
});

// Public Download Mobile Verification Endpoint
app.post("/api/download/verify", (req, res) => {
  const mobile = normalizeMobile(req.body?.mobile);
  if (mobile.length !== 10) {
    return res.status(400).json({ verified: false, error: "Enter a valid 10-digit mobile number." });
  }
  const found = serverRegisteredMobiles.get(mobile);
  if (found && found.isActive) {
    return res.json({
      verified: true,
      user: { fullName: found.fullName, mobile: found.mobile, role: found.role },
    });
  }
  return res.status(403).json({
    verified: false,
    error: "Mobile number is not registered or is inactive.",
  });
});

// AI Chat endpoint
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }
    const aiClient = getGenAI();
    if (!aiClient) {
      return res.status(200).json({
        reply:
          "Uchh Madhyamik Vidyalaya Gangauli Simri Buxar Portal. Contact: umsgangaulibuxar@gmail.com | +91 79798 26534.",
      });
    }
    const contents = [];
    if (history && Array.isArray(history)) {
      for (const item of history) {
        contents.push({
          role: item.role === "user" ? "user" : "model",
          parts: [{ text: String(item.text || "") }],
        });
      }
    }
    contents.push({ role: "user", parts: [{ text: String(message) }] });
    const response = await aiClient.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
    });
    res.json({ reply: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to generate AI response" });
  }
});

// Vite Development or Static Production Middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`UMV Gangauli Simri Buxar Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
