import express, { Request, Response, NextFunction } from "express";
import http from "http";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import {
  GSGK_AI_CAP_PER_SECTION,
  checkAiRateLimit,
  clearAiBank,
  generateAndStoreAiQuestions,
  getAiBankItems,
  getAiBankSummary,
  isValidBookId,
  isValidSectionForBook,
} from "./server/gsGkAiService";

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
  updatedAtMs: number;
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

interface ServerLibrarianAccount {
  id: string;
  userId: string;
  fullName: string;
  staffCode: string;
  mobile: string;
  email: string;
  qualification: string;
  designation: string;
  passwordSalt: string;
  passwordHash: string;
  status: "Pending" | "Approved" | "Rejected" | "Deactivated";
  isActive: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  approvedBy: string;
  note: string;
}

function normalizeLibrarianUserIdServer(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "")
    .slice(0, 48);
}

function hashLibraryPasswordServer(password: string, salt: string): string {
  return crypto
    .createHash("sha256")
    .update(`umvg_lib_v1::${salt}::${password}`, "utf8")
    .digest("hex");
}

function sanitizeLibrarianAccount(acc: ServerLibrarianAccount) {
  return {
    id: acc.id,
    userId: acc.userId,
    fullName: acc.fullName,
    staffCode: acc.staffCode,
    mobile: acc.mobile,
    email: acc.email,
    qualification: acc.qualification,
    designation: acc.designation,
    status: acc.status,
    isActive: acc.isActive,
    createdAtMs: acc.createdAtMs,
    updatedAtMs: acc.updatedAtMs,
    approvedBy: acc.approvedBy,
    note: acc.note,
  };
}

const staffOverrides = new Map<string, PublicStaffOverride>();
const deletedStaffIds = new Set<string>();
const blockedMobiles = new Set<string>();
const serverLibrarianAccounts = new Map<string, ServerLibrarianAccount>();
const deletedLibrarianIds = new Set<string>();

function loadPortalDirectoryState() {
  try {
    if (!fs.existsSync(PORTAL_DIRECTORY_FILE)) return;
    const raw = fs.readFileSync(PORTAL_DIRECTORY_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (
      parsed?.claimedAdmin &&
      typeof parsed.claimedAdmin.userId === "string" &&
      typeof parsed.claimedAdmin.salt === "string" &&
      typeof parsed.claimedAdmin.passwordHash === "string"
    ) {
      claimedAdmin = {
        userId: parsed.claimedAdmin.userId,
        salt: parsed.claimedAdmin.salt,
        passwordHash: parsed.claimedAdmin.passwordHash,
      };
    }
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
    if (parsed?.staffCredentials && typeof parsed.staffCredentials === "object") {
      for (const [staffId, cred] of Object.entries<any>(parsed.staffCredentials)) {
        if (
          !staffId ||
          deletedStaffIds.has(staffId) ||
          typeof cred?.salt !== "string" ||
          typeof cred?.passwordHash !== "string"
        ) {
          continue;
        }
        staffCredentials.set(staffId, {
          salt: cred.salt,
          passwordHash: cred.passwordHash,
          updatedAtMs: Number(cred.updatedAtMs) || Date.now(),
        });
      }
    }
    if (Array.isArray(parsed?.deletedLibrarianIds)) {
      for (const id of parsed.deletedLibrarianIds) {
        const cleanId = normalizeLibrarianUserIdServer(String(id || ""));
        if (cleanId) deletedLibrarianIds.add(cleanId);
      }
    }
    if (parsed?.librarianAccounts && typeof parsed.librarianAccounts === "object") {
      for (const [id, acc] of Object.entries<any>(parsed.librarianAccounts)) {
        const cleanId = normalizeLibrarianUserIdServer(id);
        if (
          !cleanId ||
          deletedLibrarianIds.has(cleanId) ||
          typeof acc?.passwordSalt !== "string" ||
          typeof acc?.passwordHash !== "string"
        ) {
          continue;
        }
        const status = ["Pending", "Approved", "Rejected", "Deactivated"].includes(
          String(acc.status)
        )
          ? (String(acc.status) as ServerLibrarianAccount["status"])
          : "Pending";
        serverLibrarianAccounts.set(cleanId, {
          id: cleanId,
          userId: String(acc.userId || cleanId).slice(0, 48),
          fullName: String(acc.fullName || "").slice(0, 100),
          staffCode: String(acc.staffCode || "").slice(0, 40),
          mobile: normalizeMobile(acc.mobile || ""),
          email: String(acc.email || "").slice(0, 120),
          qualification: String(acc.qualification || "").slice(0, 120),
          designation: String(acc.designation || "Librarian").slice(0, 100),
          passwordSalt: acc.passwordSalt,
          passwordHash: acc.passwordHash,
          status,
          isActive: Boolean(acc.isActive && status === "Approved"),
          createdAtMs: Number(acc.createdAtMs) || Date.now(),
          updatedAtMs: Number(acc.updatedAtMs) || Date.now(),
          approvedBy: String(acc.approvedBy || "").slice(0, 128),
          note: String(acc.note || "").slice(0, 300),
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
      claimedAdmin,
      staffOverrides: Object.fromEntries(staffOverrides.entries()),
      staffCredentials: Object.fromEntries(staffCredentials.entries()),
      deletedStaffIds: Array.from(deletedStaffIds.values()),
      librarianAccounts: Object.fromEntries(serverLibrarianAccounts.entries()),
      deletedLibrarianIds: Array.from(deletedLibrarianIds.values()),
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
      genAI = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });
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
  savePortalDirectoryState();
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
  savePortalDirectoryState();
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
  const staffMeta = req.body?.staffMeta;
  if (!staffId) {
    return res.status(400).json({ error: "Staff ID is required." });
  }
  if (!serverStaffDirectory.has(staffId) && staffMeta && typeof staffMeta === "object") {
    const metaCode = String(staffMeta.staffCode || "").trim().slice(0, 40);
    const metaName = String(staffMeta.name || "").trim().slice(0, 100);
    if (metaCode && metaName) {
      const isCt = Boolean(staffMeta.isClassTeacher && staffMeta.assignedClass);
      deletedStaffIds.delete(staffId);
      serverStaffDirectory.set(staffId, {
        id: staffId,
        staffCode: metaCode,
        name: metaName,
        mobile: normalizeMobile(staffMeta.mobileForIdCard || staffMeta.mobile || ""),
        alternateMobile: normalizeMobile(staffMeta.alternateMobile || ""),
        isActive: Boolean(staffMeta.isActive ?? true),
        isClassTeacher: isCt,
        assignedClass: isCt ? String(staffMeta.assignedClass || "").trim().slice(0, 30) : "",
      });
    }
  }
  if (!serverStaffDirectory.has(staffId)) {
    return res.status(404).json({ error: "Registered staff member not found." });
  }
  const nowMs = Number(req.body?.updatedAtMs) || Date.now();
  if (reset) {
    staffCredentials.delete(staffId);
    savePortalDirectoryState();
    return res.json({ success: true, reset: true, updatedAtMs: nowMs });
  }
  const password = String(req.body?.password || "").trim();
  if (password.length < 4 || password.length > 64) {
    return res.status(400).json({ error: "Password must be 4 to 64 characters." });
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPasswordScrypt(password, salt);
  staffCredentials.set(staffId, { salt, passwordHash, updatedAtMs: nowMs });
  savePortalDirectoryState();
  return res.json({ success: true, updatedAtMs: nowMs });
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
  const nowMs = Date.now();
  staffCredentials.set(matched.id, { salt, passwordHash, updatedAtMs: nowMs });
  savePortalDirectoryState();
  const token = issueStaffBearerToken(matched);
  return res.json({
    success: true,
    token,
    updatedAtMs: nowMs,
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
      staffId: staff.id,
      updatedAtMs: 0,
      error: "Staff password not activated yet. Complete First-Time Password Setup using your Staff Code & Registered Mobile.",
    });
  }

  const candidateHash = hashPasswordScrypt(password, cred.salt);
  if (!safeEqual(candidateHash, cred.passwordHash)) {
    return res.status(401).json({
      staffId: staff.id,
      updatedAtMs: cred.updatedAtMs,
      error: "Invalid Staff password.",
    });
  }

  const token = issueStaffBearerToken(staff);
  return res.json({
    success: true,
    token,
    updatedAtMs: cred.updatedAtMs,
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

// School Library Librarian Auth & Admin Approval/Reset Endpoints
app.post("/api/library/register", (req, res) => {
  const userIdDisplay = String(req.body?.userId || "").trim().slice(0, 48);
  const id = normalizeLibrarianUserIdServer(userIdDisplay);
  const fullName = String(req.body?.fullName || "").trim().slice(0, 100);
  const staffCode = String(req.body?.staffCode || "").trim().slice(0, 40);
  const mobile = normalizeMobile(req.body?.mobile || "");
  const email = String(req.body?.email || "").trim().slice(0, 120);
  const qualification = String(req.body?.qualification || "").trim().slice(0, 120);
  const designation = String(req.body?.designation || "Librarian").trim().slice(0, 100) || "Librarian";
  const password = String(req.body?.password || "").trim();

  if (id.length < 4) {
    return res.status(400).json({ error: "User ID must be at least 4 characters (letters, digits, _, ., -)." });
  }
  if (fullName.length < 2) {
    return res.status(400).json({ error: "Full name is required." });
  }
  if (mobile.length !== 10) {
    return res.status(400).json({ error: "Please enter a valid 10-digit mobile number." });
  }
  if (password.length < 6 || password.length > 64) {
    return res.status(400).json({ error: "Password must be 6 to 64 characters." });
  }
  if (serverLibrarianAccounts.has(id)) {
    return res.status(409).json({ error: `User ID "${id}" is already registered on the server.` });
  }

  const salt =
    typeof req.body?.passwordSalt === "string" && req.body.passwordSalt.length >= 16 && req.body.passwordSalt.length <= 64
      ? req.body.passwordSalt
      : crypto.randomBytes(16).toString("hex");
  const passwordHash = hashLibraryPasswordServer(password, salt);
  const nowMs = Number(req.body?.createdAtMs) || Date.now();

  const account: ServerLibrarianAccount = {
    id,
    userId: userIdDisplay,
    fullName,
    staffCode,
    mobile,
    email,
    qualification,
    designation,
    passwordSalt: salt,
    passwordHash,
    status: "Pending",
    isActive: false,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    approvedBy: "",
    note: "",
  };
  deletedLibrarianIds.delete(id);
  serverLibrarianAccounts.set(id, account);
  savePortalDirectoryState();
  return res.json({ success: true, account: sanitizeLibrarianAccount(account) });
});

app.post("/api/library/login", (req, res) => {
  const id = normalizeLibrarianUserIdServer(String(req.body?.userId || ""));
  const password = String(req.body?.password || "").trim();
  if (!id || !password) {
    return res.status(400).json({ ok: false, code: "invalid", error: "Enter both User ID and Password." });
  }
  const acc = serverLibrarianAccounts.get(id);
  if (!acc) {
    return res.status(404).json({ ok: false, code: "not_found", error: "Librarian User ID not found." });
  }
  const candidate = hashLibraryPasswordServer(password, acc.passwordSalt);
  if (!safeEqual(candidate, acc.passwordHash)) {
    return res.status(401).json({
      ok: false,
      code: "wrong_password",
      updatedAtMs: acc.updatedAtMs,
      error: "Incorrect Password.",
    });
  }
  if (acc.status === "Pending") {
    return res.status(403).json({
      ok: false,
      code: "pending",
      status: acc.status,
      isActive: false,
      updatedAtMs: acc.updatedAtMs,
      error: "Your account is Pending Admin Approval.",
    });
  }
  if (acc.status === "Rejected") {
    return res.status(403).json({
      ok: false,
      code: "rejected",
      status: acc.status,
      isActive: false,
      updatedAtMs: acc.updatedAtMs,
      error: "Your Librarian registration was rejected by Admin.",
    });
  }
  if (!acc.isActive || acc.status === "Deactivated") {
    return res.status(403).json({
      ok: false,
      code: "deactivated",
      status: acc.status,
      isActive: false,
      updatedAtMs: acc.updatedAtMs,
      error: "This Librarian User ID has been Deactivated by Admin.",
    });
  }
  return res.json({
    ok: true,
    updatedAtMs: acc.updatedAtMs,
    account: sanitizeLibrarianAccount(acc),
  });
});

app.post("/api/library/status-check", (req, res) => {
  const id = normalizeLibrarianUserIdServer(String(req.body?.userId || req.body?.id || ""));
  if (!id) return res.json({ found: false });
  const acc = serverLibrarianAccounts.get(id);
  if (!acc) return res.json({ found: false, deleted: deletedLibrarianIds.has(id) });
  return res.json({
    found: true,
    id: acc.id,
    status: acc.status,
    isActive: acc.isActive,
    updatedAtMs: acc.updatedAtMs,
  });
});

app.get("/api/admin/librarians", requireAdminAuth, (_req, res) => {
  const accounts = Array.from(serverLibrarianAccounts.values())
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .map(sanitizeLibrarianAccount);
  res.json({
    accounts,
    deletedIds: Array.from(deletedLibrarianIds.values()),
  });
});

app.post("/api/admin/librarians/status", requireAdminAuth, (req, res) => {
  const id = normalizeLibrarianUserIdServer(String(req.body?.id || ""));
  const status = String(req.body?.status || "");
  if (!id || !["Pending", "Approved", "Rejected", "Deactivated"].includes(status)) {
    return res.status(400).json({ error: "Valid Librarian ID and status are required." });
  }
  const typedStatus = status as ServerLibrarianAccount["status"];
  const isActive = typedStatus === "Approved";
  const nowMs = Number(req.body?.updatedAtMs) || Date.now();
  const approver = String(req.body?.approvedBy || (req as any).adminUser?.sub || "Admin").slice(0, 128);
  const note = req.body?.note !== undefined ? String(req.body.note).slice(0, 300) : undefined;

  let existing = serverLibrarianAccounts.get(id);
  if (!existing && req.body?.account && typeof req.body.account === "object") {
    const a = req.body.account;
    if (typeof a.passwordSalt === "string" && typeof a.passwordHash === "string" && a.passwordHash.length === 64) {
      existing = {
        id,
        userId: String(a.userId || id).slice(0, 48),
        fullName: String(a.fullName || "").slice(0, 100),
        staffCode: String(a.staffCode || "").slice(0, 40),
        mobile: normalizeMobile(a.mobile || ""),
        email: String(a.email || "").slice(0, 120),
        qualification: String(a.qualification || "").slice(0, 120),
        designation: String(a.designation || "Librarian").slice(0, 100),
        passwordSalt: a.passwordSalt,
        passwordHash: a.passwordHash,
        status: typedStatus,
        isActive,
        createdAtMs: Number(a.createdAtMs) || nowMs,
        updatedAtMs: nowMs,
        approvedBy: approver,
        note: note ?? "",
      };
    }
  }
  if (!existing) {
    return res.status(404).json({ error: "Librarian account not found on server." });
  }
  existing.status = typedStatus;
  existing.isActive = isActive;
  existing.updatedAtMs = nowMs;
  existing.approvedBy = approver;
  if (note !== undefined) existing.note = note;
  deletedLibrarianIds.delete(id);
  serverLibrarianAccounts.set(id, existing);
  savePortalDirectoryState();
  return res.json({ success: true, account: sanitizeLibrarianAccount(existing) });
});

app.post("/api/admin/librarians/reset-credentials", requireAdminAuth, (req, res) => {
  const oldId = normalizeLibrarianUserIdServer(String(req.body?.oldId || ""));
  const newUserIdDisplay = String(req.body?.newUserId || "").trim().slice(0, 48);
  const newPassword = String(req.body?.newPassword || "").trim();
  if (!oldId) {
    return res.status(400).json({ error: "Original Librarian ID is required." });
  }
  let target = serverLibrarianAccounts.get(oldId);
  if (!target && req.body?.account && typeof req.body.account === "object") {
    const a = req.body.account;
    if (typeof a.passwordSalt === "string" && typeof a.passwordHash === "string" && a.passwordHash.length === 64) {
      target = {
        id: oldId,
        userId: String(a.userId || oldId).slice(0, 48),
        fullName: String(a.fullName || "").slice(0, 100),
        staffCode: String(a.staffCode || "").slice(0, 40),
        mobile: normalizeMobile(a.mobile || ""),
        email: String(a.email || "").slice(0, 120),
        qualification: String(a.qualification || "").slice(0, 120),
        designation: String(a.designation || "Librarian").slice(0, 100),
        passwordSalt: a.passwordSalt,
        passwordHash: a.passwordHash,
        status: ["Pending", "Approved", "Rejected", "Deactivated"].includes(String(a.status))
          ? (String(a.status) as ServerLibrarianAccount["status"])
          : "Pending",
        isActive: Boolean(a.isActive && a.status === "Approved"),
        createdAtMs: Number(a.createdAtMs) || Date.now(),
        updatedAtMs: Number(a.updatedAtMs) || Date.now(),
        approvedBy: String(a.approvedBy || "").slice(0, 128),
        note: String(a.note || "").slice(0, 300),
      };
    }
  }
  if (!target) {
    return res.status(404).json({ error: "Librarian account not found on server." });
  }

  const finalDisplayId = newUserIdDisplay || target.userId;
  const newId = normalizeLibrarianUserIdServer(finalDisplayId);
  if (newId.length < 4) {
    return res.status(400).json({ error: "New User ID must be at least 4 characters." });
  }
  if (newPassword && (newPassword.length < 6 || newPassword.length > 64)) {
    return res.status(400).json({ error: "New Password must be 6 to 64 characters." });
  }
  if (newId !== oldId && serverLibrarianAccounts.has(newId)) {
    return res.status(409).json({ error: `User ID "${newId}" is already used by another librarian.` });
  }

  const nowMs = Number(req.body?.updatedAtMs) || Date.now();
  const approver = String(req.body?.approvedBy || (req as any).adminUser?.sub || "Admin").slice(0, 128);
  const nextSalt = newPassword ? crypto.randomBytes(16).toString("hex") : target.passwordSalt;
  const nextHash = newPassword
    ? hashLibraryPasswordServer(newPassword, nextSalt)
    : target.passwordHash;

  const updated: ServerLibrarianAccount = {
    ...target,
    id: newId,
    userId: finalDisplayId,
    passwordSalt: nextSalt,
    passwordHash: nextHash,
    updatedAtMs: nowMs,
    approvedBy: approver,
  };

  if (newId !== oldId) {
    serverLibrarianAccounts.delete(oldId);
    deletedLibrarianIds.add(oldId);
  }
  deletedLibrarianIds.delete(newId);
  serverLibrarianAccounts.set(newId, updated);
  savePortalDirectoryState();
  return res.json({ success: true, account: sanitizeLibrarianAccount(updated) });
});

app.delete("/api/admin/librarians/:id", requireAdminAuth, (req, res) => {
  const id = normalizeLibrarianUserIdServer(String(req.params.id || ""));
  if (!id) return res.status(400).json({ error: "Invalid ID." });
  serverLibrarianAccounts.delete(id);
  deletedLibrarianIds.add(id);
  savePortalDirectoryState();
  return res.json({ success: true });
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

// Live Bihar Special Rules & Competitive Exam Updates (Google News Hindi RSS, 6h cache)
interface BiharRuleUpdateItem {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  url: string;
}

const BIHAR_UPDATES_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
let biharUpdatesCache: {
  fetchedAtMs: number;
  lastSyncedAt: string;
  items: BiharRuleUpdateItem[];
} | null = null;

function decodeXmlEntities(input: string): string {
  return String(input || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function parseRssItems(xml: string, idPrefix = "bs-live"): BiharRuleUpdateItem[] {
  const items: BiharRuleUpdateItem[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of itemMatches) {
    const titleMatch = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const pubDateMatch = block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);
    const sourceMatch = block.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i);

    const rawTitle = decodeXmlEntities(titleMatch?.[1] || "");
    const rawLink = decodeXmlEntities(linkMatch?.[1] || "");
    const source = decodeXmlEntities(sourceMatch?.[1] || "आधिकारिक समाचार");
    const pubRaw = decodeXmlEntities(pubDateMatch?.[1] || "");
    const title = source && rawTitle.endsWith(` - ${source}`)
      ? rawTitle.slice(0, -(source.length + 3)).trim()
      : rawTitle;

    if (!title || title.length < 12 || !isSafeHttpUrl(rawLink)) continue;

    let publishedAt = "";
    const parsedMs = Date.parse(pubRaw);
    if (Number.isFinite(parsedMs)) {
      publishedAt = new Date(parsedMs).toISOString();
    }

    const id = `${idPrefix}-${crypto.createHash("sha1").update(rawLink).digest("hex").slice(0, 12)}`;
    items.push({ id, title, source, publishedAt, url: rawLink });
  }
  return items;
}

function get18MonthCutoffMs(now: Date = new Date()): number {
  const cutoff = new Date(now.getTime());
  cutoff.setMonth(cutoff.getMonth() - 18);
  return cutoff.getTime();
}

let currentAffairsCache: {
  fetchedAtMs: number;
  syncedDate: string;
  lastSyncedAt: string;
  items: BiharRuleUpdateItem[];
} | null = null;

app.get("/api/bihar-special/updates", async (req, res) => {
  const forceRefresh = req.query.force === "1";
  const nowMs = Date.now();
  if (
    !forceRefresh &&
    biharUpdatesCache &&
    nowMs - biharUpdatesCache.fetchedAtMs < BIHAR_UPDATES_CACHE_TTL_MS
  ) {
    return res.json({
      ok: true,
      cached: true,
      lastSyncedAt: biharUpdatesCache.lastSyncedAt,
      items: biharUpdatesCache.items,
    });
  }

  const queries = [
    "बिहार BPSC OR TRE OR BSSC नियम OR परीक्षा अपडेट",
    "बिहार सरकार नया नियम OR आरक्षण OR शिक्षा नीति",
  ];

  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const collected: BiharRuleUpdateItem[] = [];

  for (const q of queries) {
    try {
      const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=hi&gl=IN&ceid=IN:hi`;
      const response = await fetch(feedUrl, {
        headers: { "User-Agent": "UMVGangauliPortal/1.0" },
        signal: AbortSignal.timeout(7000),
      });
      if (!response.ok) continue;
      const xml = await response.text();
      for (const item of parseRssItems(xml, "bs-live")) {
        const normTitle = item.title.toLowerCase().slice(0, 70);
        if (seenUrls.has(item.url) || seenTitles.has(normTitle)) continue;
        seenUrls.add(item.url);
        seenTitles.add(normTitle);
        collected.push(item);
      }
    } catch {
      // Upstream timeout or unreachable — keep going to next feed
    }
  }

  collected.sort((a, b) => {
    const tA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return tB - tA;
  });

  const topItems = collected.slice(0, 20);
  if (topItems.length > 0) {
    const lastSyncedAt = new Date(nowMs).toISOString();
    biharUpdatesCache = {
      fetchedAtMs: nowMs,
      lastSyncedAt,
      items: topItems,
    };
    return res.json({ ok: true, cached: false, lastSyncedAt, items: topItems });
  }

  if (biharUpdatesCache) {
    return res.json({
      ok: true,
      cached: true,
      stale: true,
      lastSyncedAt: biharUpdatesCache.lastSyncedAt,
      items: biharUpdatesCache.items,
    });
  }

  return res.json({
    ok: false,
    cached: false,
    lastSyncedAt: new Date(nowMs).toISOString(),
    items: [],
  });
});

app.get("/api/current-affairs/updates", async (req, res) => {
  const forceRefresh = req.query.force === "1";
  const now = new Date();
  const nowMs = now.getTime();
  const todayStr = now.toISOString().slice(0, 10);
  const cutoffMs = get18MonthCutoffMs(now);
  const cutoffIso = new Date(cutoffMs).toISOString().slice(0, 10);

  if (
    !forceRefresh &&
    currentAffairsCache &&
    currentAffairsCache.syncedDate === todayStr &&
    nowMs - currentAffairsCache.fetchedAtMs < BIHAR_UPDATES_CACHE_TTL_MS
  ) {
    const freshCached = currentAffairsCache.items.filter((item) => {
      if (!item.publishedAt) return true;
      const ms = Date.parse(item.publishedAt);
      return Number.isFinite(ms) && ms >= cutoffMs;
    });
    return res.json({
      ok: true,
      cached: true,
      syncedDate: todayStr,
      cutoffDate: cutoffIso,
      lastSyncedAt: currentAffairsCache.lastSyncedAt,
      items: freshCached,
    });
  }

  const queries = [
    "भारत करंट अफेयर्स OR केंद्र सरकार नई योजना OR सुप्रीम कोर्ट फैसला",
    "ISRO OR DRDO मिशन OR भारतीय अर्थव्यवस्था RBI बजट",
    "अंतर्राष्ट्रीय सम्मेलन पुरस्कार सम्मान खेलकूद भारत",
    "बिहार करेंट अफेयर्स विकास योजना नियुक्तियाँ",
  ];

  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const collected: BiharRuleUpdateItem[] = [];

  for (const q of queries) {
    try {
      const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=hi&gl=IN&ceid=IN:hi`;
      const response = await fetch(feedUrl, {
        headers: { "User-Agent": "UMVGangauliPortal/1.0" },
        signal: AbortSignal.timeout(7000),
      });
      if (!response.ok) continue;
      const xml = await response.text();
      for (const item of parseRssItems(xml, "ca-live")) {
        if (item.publishedAt) {
          const itemMs = Date.parse(item.publishedAt);
          if (Number.isFinite(itemMs) && itemMs < cutoffMs) continue;
        }
        const normTitle = item.title.toLowerCase().slice(0, 70);
        if (seenUrls.has(item.url) || seenTitles.has(normTitle)) continue;
        seenUrls.add(item.url);
        seenTitles.add(normTitle);
        collected.push(item);
      }
    } catch {
      // Upstream timeout or unreachable — continue with remaining feeds
    }
  }

  collected.sort((a, b) => {
    const tA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return tB - tA;
  });

  const topItems = collected.slice(0, 40);
  if (topItems.length > 0) {
    const lastSyncedAt = now.toISOString();
    currentAffairsCache = {
      fetchedAtMs: nowMs,
      syncedDate: todayStr,
      lastSyncedAt,
      items: topItems,
    };
    return res.json({
      ok: true,
      cached: false,
      syncedDate: todayStr,
      cutoffDate: cutoffIso,
      lastSyncedAt,
      items: topItems,
    });
  }

  if (currentAffairsCache) {
    const prunedStale = currentAffairsCache.items.filter((item) => {
      if (!item.publishedAt) return true;
      const ms = Date.parse(item.publishedAt);
      return Number.isFinite(ms) && ms >= cutoffMs;
    });
    return res.json({
      ok: true,
      cached: true,
      stale: true,
      syncedDate: currentAffairsCache.syncedDate,
      cutoffDate: cutoffIso,
      lastSyncedAt: currentAffairsCache.lastSyncedAt,
      items: prunedStale,
    });
  }

  return res.json({
    ok: false,
    cached: false,
    syncedDate: todayStr,
    cutoffDate: cutoffIso,
    lastSyncedAt: now.toISOString(),
    items: [],
  });
});

// GS/GK AI Extra Competitive Exam Questions (+300 per section via Gemini Interactions API)
app.get("/api/gsgk/ai-bank/summary", (_req, res) => {
  res.json({ ok: true, ...getAiBankSummary() });
});

app.get("/api/gsgk/ai-bank", (req, res) => {
  const bookIdRaw = String(req.query.bookId || "").trim();
  const sectionRaw = String(req.query.section || "").trim().toUpperCase();
  if (!isValidBookId(bookIdRaw)) {
    return res.status(400).json({ ok: false, error: "Invalid bookId." });
  }
  const section =
    sectionRaw && isValidSectionForBook(bookIdRaw, sectionRaw)
      ? sectionRaw
      : undefined;
  const data = getAiBankItems(bookIdRaw, section);
  return res.json({
    ok: true,
    bookId: bookIdRaw,
    section: section || "ALL",
    capPerSection: GSGK_AI_CAP_PER_SECTION,
    ...data,
  });
});

app.post("/api/gsgk/ai-generate", async (req, res) => {
  const clientIp = String(
    req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local"
  )
    .split(",")[0]
    .trim();
  if (!checkAiRateLimit(clientIp)) {
    return res.status(429).json({
      ok: false,
      error: "कृपया 1 मिनट में बहुत अधिक अनुरोध न भेजें। थोड़ी देर बाद पुनः प्रयास करें।",
    });
  }

  const bookIdRaw = String(req.body?.bookId || "").trim();
  const sectionRaw = String(req.body?.section || "").trim().toUpperCase();
  if (!isValidBookId(bookIdRaw)) {
    return res.status(400).json({ ok: false, error: "Invalid bookId." });
  }
  if (!isValidSectionForBook(bookIdRaw, sectionRaw)) {
    return res.status(400).json({ ok: false, error: "Invalid section for selected book." });
  }

  const bookTitleHi = String(req.body?.bookTitleHi || bookIdRaw).trim().slice(0, 140);
  const sectionTitleHi = String(req.body?.sectionTitleHi || sectionRaw).trim().slice(0, 120);
  const sectionDescHi = String(req.body?.sectionDescHi || "").trim().slice(0, 240);
  const examTarget = String(req.body?.examTarget || "").trim().slice(0, 140);
  const rawCount = Number(req.body?.count);
  const count = Number.isFinite(rawCount) ? Math.max(5, Math.min(60, Math.round(rawCount))) : 50;
  const rawBatchIndex = Number(req.body?.batchIndex);
  const batchIndex = Number.isFinite(rawBatchIndex) && rawBatchIndex > 0 ? Math.round(rawBatchIndex) : undefined;
  const existingQuestionsSample = Array.isArray(req.body?.existingQuestionsSample)
    ? req.body.existingQuestionsSample.slice(0, 25).map((q: unknown) => String(q || "").slice(0, 120))
    : [];

  try {
    const result = await generateAndStoreAiQuestions({
      bookId: bookIdRaw,
      bookTitleHi,
      section: sectionRaw,
      sectionTitleHi,
      sectionDescHi,
      count,
      batchIndex,
      examTarget,
      existingQuestionsSample,
    });
    if (!result.ok) {
      const errMsg =
        typeof result.error === "string" && result.error.trim()
          ? result.error.trim()
          : "AI प्रश्न जनरेट करने में त्रुटि हुई।";
      return res.status(result.status).json({ ok: false, error: errMsg });
    }
    return res.json(result);
  } catch (err: any) {
    const errMsg =
      typeof err?.message === "string" && err.message.trim()
        ? err.message.trim()
        : "AI प्रश्न जनरेट करने में त्रुटि हुई।";
    return res.status(500).json({
      ok: false,
      error: errMsg,
    });
  }
});

app.delete("/api/gsgk/ai-bank", requireAdminAuth, (req, res) => {
  const bookIdRaw = String(req.query.bookId || "").trim();
  const sectionRaw = String(req.query.section || "").trim().toUpperCase();
  const bookId = bookIdRaw && isValidBookId(bookIdRaw) ? bookIdRaw : undefined;
  const section =
    bookId && sectionRaw && isValidSectionForBook(bookId, sectionRaw)
      ? sectionRaw
      : undefined;
  const summary = clearAiBank(bookId, section);
  res.json({ ok: true, ...summary });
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
