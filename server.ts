import express, { Request, Response, NextFunction } from "express";
import http from "http";
import fs from "fs";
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

interface ServerStaffRecord {
  id: string;
  staffCode: string;
  name: string;
  mobile: string;
  alternateMobile?: string;
  isActive: boolean;
  isClassTeacher: boolean;
  assignedClass: string;
}

interface StaffCredentialHash {
  salt: string;
  passwordHash: string;
}

const serverStaffDirectory = new Map<string, ServerStaffRecord>([
  [
    "staff-1",
    {
      id: "staff-1",
      staffCode: "UMVG-STF-01",
      name: "Anil Kumar Pandey",
      mobile: "7979826534",
      alternateMobile: "9431088211",
      isActive: true,
      isClassTeacher: false,
      assignedClass: "",
    },
  ],
  [
    "staff-2",
    {
      id: "staff-2",
      staffCode: "UMVG-STF-02",
      name: "Sri Rajeshwar Prasad Verma",
      mobile: "9431852104",
      alternateMobile: "9931244019",
      isActive: true,
      isClassTeacher: true,
      assignedClass: "Class 10",
    },
  ],
  [
    "staff-3",
    {
      id: "staff-3",
      staffCode: "UMVG-STF-03",
      name: "Smt. Anjali Tiwari",
      mobile: "9431265890",
      alternateMobile: "",
      isActive: true,
      isClassTeacher: true,
      assignedClass: "Class 9",
    },
  ],
  [
    "staff-4",
    {
      id: "staff-4",
      staffCode: "UMVG-STF-04",
      name: "Sri Arvind Kumar Choubey",
      mobile: "9122044819",
      alternateMobile: "",
      isActive: true,
      isClassTeacher: false,
      assignedClass: "",
    },
  ],
  [
    "staff-5",
    {
      id: "staff-5",
      staffCode: "UMVG-STF-05",
      name: "Smt. Pooja Kumari Pandey",
      mobile: "9934172056",
      alternateMobile: "",
      isActive: true,
      isClassTeacher: false,
      assignedClass: "",
    },
  ],
]);

const staffCredentials = new Map<string, StaffCredentialHash>();

function findActiveStaffByIdentifier(identifierRaw: string): ServerStaffRecord | undefined {
  const clean = String(identifierRaw || "").trim();
  if (!clean) return undefined;
  const digits = normalizeMobile(clean);
  for (const st of serverStaffDirectory.values()) {
    if (!st.isActive) continue;
    if (st.staffCode.trim().toLowerCase() === clean.toLowerCase()) return st;
    if (
      digits.length === 10 &&
      (normalizeMobile(st.mobile) === digits ||
        (st.alternateMobile && normalizeMobile(st.alternateMobile) === digits))
    ) {
      return st;
    }
  }
  return undefined;
}

function issueStaffBearerToken(staff: ServerStaffRecord): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: staff.id,
      staffCode: staff.staffCode,
      role: "staff",
      isClassTeacher: staff.isClassTeacher,
      assignedClass: staff.assignedClass,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyStaffBearerToken(token: string): { sub: string; staffCode: string; role: string } | null {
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
    if (!parsed || parsed.role !== "staff" || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return {
      sub: String(parsed.sub),
      staffCode: String(parsed.staffCode || ""),
      role: "staff",
    };
  } catch {
    return null;
  }
}

function requireStaffAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Staff authentication required." });
  }
  const token = header.slice(7).trim();
  const verified = verifyStaffBearerToken(token);
  if (!verified) {
    return res.status(401).json({ error: "Invalid or expired Staff session." });
  }
  const staff = serverStaffDirectory.get(verified.sub);
  if (!staff || !staff.isActive) {
    return res.status(403).json({ error: "Staff account is inactive or removed." });
  }
  (req as any).staffUser = staff;
  next();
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

// Non-secret public staff I-Card overrides & mobile verification state persisted across server restarts
const PORTAL_DIRECTORY_FILE = path.resolve(process.cwd(), ".umvg-portal-directory.json");

interface PublicStaffOverride {
  data: Record<string, any>;
  updatedAtMs: number;
}

const staffOverrides = new Map<string, PublicStaffOverride>();
const deletedStaffIds = new Set<string>();
const blockedMobiles = new Set<string>();

function loadPortalDirectoryState() {
  try {
    if (!fs.existsSync(PORTAL_DIRECTORY_FILE)) return;
    const raw = fs.readFileSync(PORTAL_DIRECTORY_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.deletedStaffIds)) {
      for (const id of parsed.deletedStaffIds) {
        const cleanId = String(id || "").trim();
        if (cleanId) {
          deletedStaffIds.add(cleanId);
          serverStaffDirectory.delete(cleanId);
        }
      }
    }
    if (parsed?.staffOverrides && typeof parsed.staffOverrides === "object") {
      for (const [id, entry] of Object.entries<any>(parsed.staffOverrides)) {
        if (!id || deletedStaffIds.has(id) || !entry?.data) continue;
        staffOverrides.set(id, {
          data: entry.data,
          updatedAtMs: Number(entry.updatedAtMs) || Date.now(),
        });
        const d = entry.data;
        serverStaffDirectory.set(id, {
          id,
          staffCode: String(d.staffCode || "").slice(0, 40),
          name: String(d.name || "").slice(0, 100),
          mobile: normalizeMobile(d.mobileForIdCard || ""),
          alternateMobile: normalizeMobile(d.alternateMobile || ""),
          isActive: Boolean(d.isActive ?? true),
          isClassTeacher: Boolean(d.isClassTeacher && d.assignedClass),
          assignedClass: d.isClassTeacher ? String(d.assignedClass || "").slice(0, 30) : "",
        });
      }
    }
    if (Array.isArray(parsed?.blockedMobiles)) {
      for (const mob of parsed.blockedMobiles) {
        const clean = normalizeMobile(mob);
        if (clean.length === 10) blockedMobiles.add(clean);
      }
    }
    if (Array.isArray(parsed?.registeredMobiles)) {
      serverRegisteredMobiles.clear();
      for (const item of parsed.registeredMobiles) {
        const clean = normalizeMobile(item?.mobile);
        if (clean.length === 10) {
          serverRegisteredMobiles.set(clean, {
            id: String(item.id || `mob-${clean}`),
            fullName: String(item.fullName || "Registered User").slice(0, 100),
            mobile: clean,
            role: String(item.role || "Student"),
            isActive: Boolean(item.isActive ?? true),
          });
        }
      }
    }
  } catch {
    // ignore corrupt/unreadable directory cache
  }
}

function savePortalDirectoryState() {
  try {
    const payload = {
      staffOverrides: Object.fromEntries(staffOverrides.entries()),
      deletedStaffIds: Array.from(deletedStaffIds.values()),
      registeredMobiles: Array.from(serverRegisteredMobiles.values()),
      blockedMobiles: Array.from(blockedMobiles.values()),
    };
    fs.writeFileSync(PORTAL_DIRECTORY_FILE, JSON.stringify(payload), "utf8");
  } catch {
    // ignore write errors in read-only environments
  }
}

function isMobileUsedByAnotherActiveStaff(mobile: string, excludeStaffId?: string): boolean {
  const clean = normalizeMobile(mobile);
  if (clean.length !== 10) return false;
  for (const st of serverStaffDirectory.values()) {
    if (excludeStaffId && st.id === excludeStaffId) continue;
    if (!st.isActive) continue;
    if (normalizeMobile(st.mobile) === clean || normalizeMobile(st.alternateMobile || "") === clean) {
      return true;
    }
  }
  return false;
}

loadPortalDirectoryState();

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

// Admin-protected self credential reset (User ID & Password)
app.post("/api/admin/reset-credentials", requireAdminAuth, (req, res) => {
  if (isEnvAdminConfigured()) {
    return res.status(409).json({
      error:
        "Admin User ID & Password are managed by environment secrets (ADMIN_USER_ID / ADMIN_PASSWORD). Update them in Settings → Secrets.",
    });
  }
  const newUserId = String(req.body?.newUserId || "").trim();
  const newPassword = String(req.body?.newPassword || "").trim();
  if (
    newUserId.length < 4 ||
    newUserId.length > 64 ||
    newPassword.length < 4 ||
    newPassword.length > 64
  ) {
    return res.status(400).json({
      error: "New User ID and Password must be between 4 and 64 characters.",
    });
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPasswordScrypt(newPassword, salt);
  claimedAdmin = { userId: newUserId, salt, passwordHash };
  const token = issueAdminBearerToken(newUserId);
  return res.json({ success: true, token, userId: newUserId });
});

// Public non-PII staff I-Card overrides (keeps Home/Staff views synced even without Google sign-in)
app.get("/api/public/staff-directory", (_req, res) => {
  res.json({
    overrides: Object.fromEntries(staffOverrides.entries()),
    deletedIds: Array.from(deletedStaffIds.values()),
  });
});

// Admin-protected Full Public Staff Profile Sync (updates I-card fields & syncs registered/replaced mobiles)
app.post("/api/admin/staff-profile", requireAdminAuth, (req, res) => {
  const member = req.body?.member;
  const id = String(member?.id || "").trim().slice(0, 80);
  const staffCode = String(member?.staffCode || "").trim().slice(0, 40);
  const name = String(member?.name || "").trim().slice(0, 100);
  if (!id || !staffCode || !name) {
    return res.status(400).json({ error: "Staff ID, code, and name are required." });
  }

  const cleanMobile = normalizeMobile(member.mobileForIdCard || "");
  const cleanAlt = normalizeMobile(member.alternateMobile || "");
  const isActive = Boolean(member.isActive ?? true);
  const approvalStatus =
    member.approvalStatus === "Rejected" || member.approvalStatus === "Pending"
      ? member.approvalStatus
      : member.downloadApproved === false
      ? "Pending"
      : "Approved";
  const downloadApproved = approvalStatus === "Approved";
  const isClassTeacher = Boolean(member.isClassTeacher && member.assignedClass);
  const assignedClass = isClassTeacher ? String(member.assignedClass || "").trim().slice(0, 30) : "";

  const sanitizedMember = {
    id,
    staffCode,
    name,
    nameHi: String(member.nameHi || "").slice(0, 100),
    designation: String(member.designation || "Teacher").slice(0, 100),
    subject: String(member.subject || "General").slice(0, 100),
    qualification: String(member.qualification || "").slice(0, 120),
    teacherType: String(member.teacherType || "BPSC TRE").slice(0, 60),
    joiningYear: String(member.joiningYear || "2024").slice(0, 20),
    dateOfJoining: String(member.dateOfJoining || "").slice(0, 15),
    dob: String(member.dob || "").trim().slice(0, 30),
    pranNumber: String(member.pranNumber || "").slice(0, 30),
    photoDataUrl: String(member.photoDataUrl || "").slice(0, 250000),
    isActive,
    downloadApproved,
    approvalStatus,
    isClassTeacher,
    assignedClass,
    order: typeof member.order === "number" ? member.order : 99,
    mobileForIdCard: String(member.mobileForIdCard || "").slice(0, 30),
    alternateMobile: String(member.alternateMobile || "").slice(0, 20),
    bloodGroup: String(member.bloodGroup || "").slice(0, 10),
    correspondenceAddress: String(member.correspondenceAddress || "").slice(0, 250),
    email: String(member.email || "").slice(0, 120),
  };

  const updatedAtMs = Number(req.body?.updatedAtMs) || Date.now();
  deletedStaffIds.delete(id);
  staffOverrides.set(id, { data: sanitizedMember, updatedAtMs });

  serverStaffDirectory.set(id, {
    id,
    staffCode,
    name,
    mobile: cleanMobile,
    alternateMobile: cleanAlt,
    isActive,
    isClassTeacher,
    assignedClass,
  });

  const nextNums = new Set([cleanMobile, cleanAlt].filter((n) => n.length === 10));
  const prevMobiles = Array.isArray(req.body?.prevMobiles) ? req.body.prevMobiles : [];
  for (const prevRaw of prevMobiles) {
    const prevNum = normalizeMobile(prevRaw);
    if (prevNum.length === 10 && !nextNums.has(prevNum) && !isMobileUsedByAnotherActiveStaff(prevNum, id)) {
      serverRegisteredMobiles.delete(prevNum);
      blockedMobiles.add(prevNum);
    }
  }

  for (const nextNum of nextNums) {
    if (downloadApproved && isActive) {
      blockedMobiles.delete(nextNum);
      serverRegisteredMobiles.set(nextNum, {
        id: `mob-staff-${id}-${nextNum}`,
        fullName: name,
        mobile: nextNum,
        role:
          sanitizedMember.teacherType === "Principal" ||
          /principal|pradhanaadhyapak/i.test(sanitizedMember.designation)
            ? "Principal"
            : "Teacher",
        isActive: true,
      });
    } else {
      serverRegisteredMobiles.delete(nextNum);
      if (!isMobileUsedByAnotherActiveStaff(nextNum, id)) {
        blockedMobiles.add(nextNum);
      }
    }
  }

  savePortalDirectoryState();
  return res.json({ success: true, staff: sanitizedMember, updatedAtMs });
});

// Admin-protected Staff Roster Sync & Password Management
app.post("/api/admin/staff-sync", requireAdminAuth, (req, res) => {
  const id = String(req.body?.id || "").trim().slice(0, 80);
  const staffCode = String(req.body?.staffCode || "").trim().slice(0, 40);
  const name = String(req.body?.name || "").trim().slice(0, 100);
  const mobile = normalizeMobile(req.body?.mobileForIdCard || req.body?.mobile || "");
  const alternateMobile = normalizeMobile(req.body?.alternateMobile || "");
  const isActive = Boolean(req.body?.isActive ?? true);
  const isClassTeacher = Boolean(req.body?.isClassTeacher ?? false);
  const assignedClass = isClassTeacher
    ? String(req.body?.assignedClass || "").trim().slice(0, 30)
    : "";

  if (!id || !staffCode || !name) {
    return res.status(400).json({ error: "Staff ID, code, and name are required." });
  }

  const prev = serverStaffDirectory.get(id);
  const record: ServerStaffRecord = {
    id,
    staffCode,
    name,
    mobile,
    alternateMobile,
    isActive,
    isClassTeacher: Boolean(isClassTeacher && assignedClass),
    assignedClass,
  };
  deletedStaffIds.delete(id);
  serverStaffDirectory.set(id, record);

  if (prev) {
    const nextSet = new Set([mobile, alternateMobile].filter((n) => n.length === 10));
    for (const prevMob of [normalizeMobile(prev.mobile), normalizeMobile(prev.alternateMobile || "")]) {
      if (prevMob.length === 10 && !nextSet.has(prevMob) && !isMobileUsedByAnotherActiveStaff(prevMob, id)) {
        serverRegisteredMobiles.delete(prevMob);
        blockedMobiles.add(prevMob);
      }
    }
  }
  savePortalDirectoryState();
  return res.json({ success: true, staff: record });
});

app.delete("/api/admin/staff-sync/:id", requireAdminAuth, (req, res) => {
  const id = String(req.params.id || "").trim();
  const prev = serverStaffDirectory.get(id);
  if (prev) {
    for (const prevMob of [normalizeMobile(prev.mobile), normalizeMobile(prev.alternateMobile || "")]) {
      if (prevMob.length === 10 && !isMobileUsedByAnotherActiveStaff(prevMob, id)) {
        serverRegisteredMobiles.delete(prevMob);
        blockedMobiles.add(prevMob);
      }
    }
  }
  serverStaffDirectory.delete(id);
  staffCredentials.delete(id);
  staffOverrides.delete(id);
  if (id) deletedStaffIds.add(id);
  savePortalDirectoryState();
  return res.json({ success: true });
});

app.post("/api/admin/staff-password", requireAdminAuth, (req, res) => {
  const staffId = String(req.body?.staffId || "").trim();
  const reset = Boolean(req.body?.reset);
  if (!staffId || !serverStaffDirectory.has(staffId)) {
    return res.status(404).json({ error: "Registered staff member not found." });
  }
  if (reset) {
    staffCredentials.delete(staffId);
    return res.json({ success: true, reset: true });
  }
  const password = String(req.body?.password || "").trim();
  if (password.length < 4 || password.length > 64) {
    return res.status(400).json({ error: "Password must be 4 to 64 characters." });
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPasswordScrypt(password, salt);
  staffCredentials.set(staffId, { salt, passwordHash });
  return res.json({ success: true });
});

// Staff Auth Endpoints (Lookup, First-Time Claim, Login, Session)
app.post("/api/staff/status", (req, res) => {
  const identifier = String(req.body?.identifier || "").trim();
  const staff = findActiveStaffByIdentifier(identifier);
  if (!staff) {
    return res.status(404).json({
      found: false,
      error: "No active registered staff found for this Staff Code or Mobile Number.",
    });
  }
  return res.json({
    found: true,
    staffId: staff.id,
    staffCode: staff.staffCode,
    name: staff.name,
    isClassTeacher: staff.isClassTeacher,
    assignedClass: staff.assignedClass,
    hasPassword: staffCredentials.has(staff.id),
  });
});

app.post("/api/staff/claim-password", (req, res) => {
  const staffCode = String(req.body?.staffCode || "").trim();
  const mobile = normalizeMobile(req.body?.mobile || "");
  const password = String(req.body?.password || "").trim();

  if (!staffCode || mobile.length !== 10 || password.length < 4 || password.length > 64) {
    return res.status(400).json({
      error: "Staff Code, 10-digit Registered Mobile, and Password (4-64 chars) are required.",
    });
  }

  let matched: ServerStaffRecord | undefined;
  for (const st of serverStaffDirectory.values()) {
    if (
      st.isActive &&
      st.staffCode.trim().toLowerCase() === staffCode.toLowerCase() &&
      (normalizeMobile(st.mobile) === mobile ||
        (st.alternateMobile && normalizeMobile(st.alternateMobile) === mobile))
    ) {
      matched = st;
      break;
    }
  }

  if (!matched) {
    return res.status(403).json({
      error: "Staff Code and Registered Mobile Number do not match any active staff record.",
    });
  }

  if (staffCredentials.has(matched.id)) {
    return res.status(403).json({
      error: "Staff password is already activated. Please log in directly or contact Admin to reset.",
    });
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPasswordScrypt(password, salt);
  staffCredentials.set(matched.id, { salt, passwordHash });
  const token = issueStaffBearerToken(matched);
  return res.json({
    success: true,
    token,
    staff: {
      id: matched.id,
      staffCode: matched.staffCode,
      name: matched.name,
      isClassTeacher: matched.isClassTeacher,
      assignedClass: matched.assignedClass,
    },
  });
});

app.post("/api/staff/login", (req, res) => {
  const identifier = String(req.body?.identifier || "").trim();
  const password = String(req.body?.password || "").trim();
  if (!identifier || !password) {
    return res.status(400).json({ error: "Staff Code / Mobile Number and Password are required." });
  }

  const staff = findActiveStaffByIdentifier(identifier);
  if (!staff) {
    return res.status(404).json({ error: "No active registered staff found for this ID or mobile." });
  }

  const cred = staffCredentials.get(staff.id);
  if (!cred) {
    return res.status(428).json({
      needsPasswordSetup: true,
      error: "Staff password not activated yet. Complete First-Time Password Setup using your Staff Code & Registered Mobile.",
    });
  }

  const candidateHash = hashPasswordScrypt(password, cred.salt);
  if (!safeEqual(candidateHash, cred.passwordHash)) {
    return res.status(401).json({ error: "Invalid Staff password." });
  }

  const token = issueStaffBearerToken(staff);
  return res.json({
    success: true,
    token,
    staff: {
      id: staff.id,
      staffCode: staff.staffCode,
      name: staff.name,
      isClassTeacher: staff.isClassTeacher,
      assignedClass: staff.assignedClass,
    },
  });
});

app.get("/api/staff/session", requireStaffAuth, (req, res) => {
  const staff = (req as any).staffUser as ServerStaffRecord;
  res.json({
    authenticated: true,
    staff: {
      id: staff.id,
      staffCode: staff.staffCode,
      name: staff.name,
      isClassTeacher: staff.isClassTeacher,
      assignedClass: staff.assignedClass,
    },
  });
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
  if (isActive) {
    blockedMobiles.delete(mobile);
    serverRegisteredMobiles.set(mobile, entry);
  } else {
    serverRegisteredMobiles.set(mobile, entry);
    blockedMobiles.add(mobile);
  }
  savePortalDirectoryState();
  res.json({ success: true, entry });
});

app.post("/api/admin/mobile-sync", requireAdminAuth, (req, res) => {
  const prevMobiles = Array.isArray(req.body?.prevMobiles) ? req.body.prevMobiles : [];
  const nextMobiles = Array.isArray(req.body?.nextMobiles) ? req.body.nextMobiles : [];
  const fullName = String(req.body?.fullName || "Registered User").trim().slice(0, 100);
  const role = String(req.body?.role || "Student").trim();
  const isActive = Boolean(req.body?.isActive ?? true);
  const baseId = String(req.body?.id || "sync").trim().slice(0, 60);

  const nextSet = new Set<string>(
    nextMobiles.map((m: unknown) => normalizeMobile(String(m || ""))).filter((d: string) => d.length === 10)
  );
  for (const prevRaw of prevMobiles) {
    const prevNum = normalizeMobile(prevRaw);
    if (prevNum.length === 10 && !nextSet.has(prevNum) && !isMobileUsedByAnotherActiveStaff(prevNum)) {
      serverRegisteredMobiles.delete(prevNum);
      blockedMobiles.add(prevNum);
    }
  }

  for (const nextNum of nextSet) {
    if (isActive) {
      blockedMobiles.delete(nextNum);
      serverRegisteredMobiles.set(nextNum, {
        id: `${baseId}-${nextNum}`,
        fullName,
        mobile: nextNum,
        role,
        isActive: true,
      });
    } else {
      serverRegisteredMobiles.delete(nextNum);
      if (!isMobileUsedByAnotherActiveStaff(nextNum)) {
        blockedMobiles.add(nextNum);
      }
    }
  }

  savePortalDirectoryState();
  res.json({ success: true });
});

app.delete("/api/admin/registered-mobiles/:mobile", requireAdminAuth, (req, res) => {
  const mobile = normalizeMobile(req.params.mobile);
  serverRegisteredMobiles.delete(mobile);
  if (mobile.length === 10) blockedMobiles.add(mobile);
  savePortalDirectoryState();
  res.json({ success: true });
});

// Public Download Mobile Verification Endpoint
app.post("/api/download/verify", (req, res) => {
  const mobile = normalizeMobile(req.body?.mobile);
  if (mobile.length !== 10) {
    return res.status(400).json({ verified: false, error: "Enter a valid 10-digit mobile number." });
  }
  const found = serverRegisteredMobiles.get(mobile);
  if (found && found.isActive && !blockedMobiles.has(mobile)) {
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
          "Uchch Madhyamik Vidyalaya Gangauli Simri Buxar Portal. Contact: umsgangaulibuxar@gmail.com | +91 79798 26534.",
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
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const hmrDisabled = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: "spa",
    });

    app.get("/manifest.webmanifest", (_req, res) => {
      res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.send(
        JSON.stringify({
          id: "/",
          name: "UCHCH MADHYAMIK VIDYALAYA GANGAULI SIMRI BUXAR",
          short_name: "UMV Gangauli",
          description:
            "Official School Portal of Uchch Madhyamik Vidyalaya Gangauli, Simri, Buxar (Bihar) — Admissions, ID Cards, Marksheets, Certificates, Notices & Timings.",
          theme_color: "#1E3A8A",
          background_color: "#FBF9F5",
          display: "standalone",
          display_override: ["standalone", "minimal-ui"],
          orientation: "portrait-primary",
          lang: "hi",
          dir: "ltr",
          start_url: "/",
          scope: "/",
          prefer_related_applications: false,
          categories: ["education", "productivity"],
          icons: [
            {
              src: "/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-maskable-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        })
      );
    });

    app.get("/@vite-plugin-pwa/pwa-entry-point-loaded", (_req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.type("application/javascript").send(
        `export default function registerDevSW() {
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/dev-sw.js", { scope: "/" }).catch(() => {});
  }
}`
      );
    });

    app.get("/dev-sw.js", (_req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.setHeader("Service-Worker-Allowed", "/");
      res.type("application/javascript").send(
        `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});`
      );
    });

    if (hmrDisabled) {
      app.get("/@vite/client", async (_req, res, next) => {
        try {
          const result = await vite.transformRequest("/@vite/client");
          if (!result) return next();
          const patched = result.code.replace(
            "async connect(handlers) {",
            "async connect(_handlers) { return;"
          );
          res.type("application/javascript").send(patched);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          if (normalized.endsWith("manifest.webmanifest")) {
            res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
            return;
          }
          if (
            normalized.endsWith("/sw.js") ||
            /\/workbox-[^/]+\.js$/.test(normalized) ||
            normalized.endsWith("/version.json") ||
            normalized.endsWith("/index.html")
          ) {
            res.setHeader(
              "Cache-Control",
              "no-store, no-cache, must-revalidate, proxy-revalidate"
            );
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
            if (normalized.endsWith("/sw.js")) {
              res.setHeader("Service-Worker-Allowed", "/");
            }
            return;
          }
          if (/\/assets\/[^/]+\.(js|css|woff2?)$/.test(normalized)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, proxy-revalidate"
      );
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`UMV Gangauli Simri Buxar Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
