import { Router } from "express";
import * as storage from "./storage";
import * as auth from "./auth";
import { requireAdmin, checkRate, clientIp, type AuthedRequest } from "./auth";
import { importCompanies, importJobs } from "./imports";
import { buildExportWorkbook, EXPORT_FILENAME } from "./exportXlsx";
import { checkLinksBatch } from "./linkChecker";
import { extractFromText, extractFromUrl, ssrfGuard } from "./extraction";
import { findCompanyMatch } from "../shared/companyName";
import { validateOptionalJobUrl } from "../shared/urlSafety";
import {
  JOB_CATEGORIES,
  JOB_STATUSES,
  JOB_TYPES,
  isBannedEmployer,
  isGenericTitle,
  normalizeEnumValue,
} from "../shared/constants";

export const api = Router();

// ============ Auth ============

api.post("/auth/login", async (req, res) => {
  if (!checkRate(`login:${clientIp(req)}`, 20, 15 * 60 * 1000)) {
    return res.status(429).json({ message: "Too many login attempts. Try again later." });
  }
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: "Email and password required" });
  const result = await auth.login(String(email), String(password));
  if (!result) return res.status(401).json({ message: "Invalid email or password" });
  res.json(result);
});

api.post("/auth/logout", requireAdmin, (req: AuthedRequest, res) => {
  if (req.sessionToken) storage.deleteSession(req.sessionToken);
  res.json({ ok: true });
});

api.get("/auth/me", requireAdmin, (req: AuthedRequest, res) => {
  res.json({ email: req.adminEmail });
});

api.post("/auth/change-password", requireAdmin, async (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const ok = await auth.changePassword(req.adminId!, String(currentPassword || ""), String(newPassword || ""));
  if (!ok) return res.status(400).json({ message: "Check your current password (min 8 chars for new)." });
  res.json({ ok: true });
});

api.post("/auth/reset-password", async (req, res) => {
  if (!checkRate(`reset:${clientIp(req)}`, 10, 15 * 60 * 1000)) {
    return res.status(429).json({ message: "Too many reset attempts. Try again later." });
  }
  const { email, recoveryKey, newPassword } = req.body || {};
  const ok = await auth.resetPasswordWithRecoveryKey(
    String(email || ""),
    String(recoveryKey || ""),
    String(newPassword || ""),
  );
  if (!ok) return res.status(400).json({ message: "Reset failed. Check your email, recovery key, and new password (min 8 chars)." });
  res.json({ ok: true });
});

api.get("/auth/recovery-key", requireAdmin, (_req, res) => {
  res.json({ exists: auth.recoveryKeyExists() });
});

api.post("/auth/recovery-key", requireAdmin, async (_req, res) => {
  const plaintext = auth.generateRecoveryKeyPlaintext();
  await auth.setRecoveryKey(plaintext);
  res.json({ recoveryKey: plaintext });
});

// ============ Jobs (public reads) ============

api.get("/jobs", (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "Active";
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  res.json(storage.listJobs({ status, category, q, limit: 5000 }));
});

api.get("/jobs/:id", (req, res) => {
  const job = storage.getJob(req.params.id);
  if (!job) return res.status(404).json({ message: "Job not found" });
  res.json(job);
});

api.get("/companies", (_req, res) => {
  res.json(storage.listCompanies());
});

// ============ Jobs (admin writes) ============

function validateJobPayload(
  body: Record<string, unknown>,
  { requireCore }: { requireCore: boolean },
): { ok: true; data: Record<string, unknown> } | { ok: false; status: number; message: string } {
  const data: Record<string, unknown> = {};

  if (requireCore || body.job_title !== undefined) {
    const title = String(body.job_title || "").trim();
    if (!title) return { ok: false, status: 400, message: "Job title is required" };
    if (isGenericTitle(title)) return { ok: false, status: 400, message: "Job title is too generic" };
    data.job_title = title;
  }
  if (requireCore || body.company_id !== undefined) {
    const companyId = String(body.company_id || "").trim();
    if (!companyId) return { ok: false, status: 400, message: "Company is required" };
    const company = storage.getCompany(companyId);
    if (!company) return { ok: false, status: 400, message: "Company not found" };
    if (isBannedEmployer(company.company_name)) {
      return { ok: false, status: 400, message: "This employer is not allowed" };
    }
    data.company_id = companyId;
  }
  if (body.job_url !== undefined) {
    const check = validateOptionalJobUrl(body.job_url == null ? "" : String(body.job_url));
    if (!check.ok) return { ok: false, status: 400, message: check.error };
    data.job_url = check.value || null;
  }
  for (const field of ["location", "salary_range", "notes"] as const) {
    if (body[field] !== undefined) {
      const v = body[field] == null ? "" : String(body[field]).trim();
      data[field] = v || null;
    }
  }
  if (body.category !== undefined) {
    const v = body.category == null ? "" : String(body.category);
    data.category = v && v !== "none" ? normalizeEnumValue(v, JOB_CATEGORIES) : null;
  }
  if (body.job_type !== undefined) {
    const v = body.job_type == null ? "" : String(body.job_type);
    data.job_type = v && v !== "none" ? normalizeEnumValue(v, JOB_TYPES) : null;
  }
  if (body.status !== undefined) {
    const v = normalizeEnumValue(String(body.status || ""), JOB_STATUSES);
    if (v) data.status = v;
  }
  return { ok: true, data };
}

api.post("/jobs", requireAdmin, (req, res) => {
  const check = validateJobPayload(req.body || {}, { requireCore: true });
  if (!check.ok) return res.status(check.status).json({ message: check.message });
  const status = (check.data.status as string) || "Active";
  const payload = { ...check.data, status } as Parameters<typeof storage.createJob>[0];
  const job = storage.createJob(payload);
  res.status(201).json(job);
});

api.patch("/jobs/:id", requireAdmin, (req, res) => {
  const existing = storage.getJob(req.params.id);
  if (!existing) return res.status(404).json({ message: "Job not found" });
  const check = validateJobPayload(req.body || {}, { requireCore: false });
  if (!check.ok) return res.status(check.status).json({ message: check.message });
  const job = storage.updateJob(req.params.id, check.data as never);
  res.json(job);
});

api.delete("/jobs/:id", requireAdmin, (req, res) => {
  const ok = storage.deleteJob(req.params.id);
  if (!ok) return res.status(404).json({ message: "Job not found" });
  res.json({ ok: true });
});

api.post("/jobs/bulk", requireAdmin, (req, res) => {
  const body = req.body || {};
  const ids: string[] = Array.isArray(body.ids) ? body.ids.map(String) : [];
  if (!ids.length) return res.status(400).json({ message: "No job ids provided" });
  const action = body.action === "delete" ? "delete" : "update";

  if (action === "delete") {
    let deleted = 0;
    for (const id of ids) if (storage.deleteJob(id)) deleted++;
    return res.json({ deleted });
  }

  // Accept both flat { category, status } and nested { updates: {...} };
  // nested takes precedence when present.
  const updates = body.updates && typeof body.updates === "object" ? body.updates : body;
  const patch: Record<string, unknown> = {};
  if (updates.category !== undefined && updates.category !== null && updates.category !== "") {
    const cat = normalizeEnumValue(String(updates.category), JOB_CATEGORIES);
    if (cat) patch.category = cat;
  }
  if (updates.status !== undefined && updates.status !== null && updates.status !== "") {
    const st = normalizeEnumValue(String(updates.status), JOB_STATUSES);
    if (st) patch.status = st;
  }
  if (!Object.keys(patch).length) return res.status(400).json({ message: "Nothing to update" });
  let updated = 0;
  for (const id of ids) {
    if (storage.updateJob(id, patch as never)) updated++;
  }
  res.json({ updated });
});

// ============ Companies (admin writes) ============

api.post("/companies", requireAdmin, (req, res) => {
  const body = req.body || {};
  const name = String(body.company_name || "").trim();
  if (!name) return res.status(400).json({ message: "Company name is required" });
  if (isBannedEmployer(name)) return res.status(400).json({ message: "This employer is not allowed" });

  const fields = {
    industry: body.industry ? String(body.industry) : null,
    city: body.city ? String(body.city) : null,
    state: body.state ? String(body.state) : null,
    careers_url: body.careers_url ? String(body.careers_url) : null,
    notes: body.notes ? String(body.notes) : null,
  };

  const overwriteId = body.overwriteId ? String(body.overwriteId) : null;
  if (overwriteId) {
    const updated = storage.updateCompany(overwriteId, { company_name: name, ...fields });
    if (!updated) return res.status(404).json({ message: "Company to overwrite not found" });
    return res.json(updated);
  }

  const match = findCompanyMatch(
    { company_name: name, careers_url: fields.careers_url },
    storage.listCompanies(),
  );
  if (match) {
    return res.status(409).json({
      duplicate: true,
      match: match.match,
      reason: match.reason,
      message: `A company matching "${name}" (reason: ${match.reason}) already exists.`,
    });
  }

  const company = storage.createCompany({ company_name: name, ...fields });
  res.status(201).json(company);
});

api.patch("/companies/:id", requireAdmin, (req, res) => {
  const body = req.body || {};
  const patch: Record<string, unknown> = {};
  if (body.company_name !== undefined) {
    const name = String(body.company_name || "").trim();
    if (!name) return res.status(400).json({ message: "Company name is required" });
    if (isBannedEmployer(name)) return res.status(400).json({ message: "This employer is not allowed" });
    patch.company_name = name;
  }
  for (const field of ["industry", "city", "state", "careers_url", "notes"] as const) {
    if (body[field] !== undefined) {
      const v = body[field] == null ? "" : String(body[field]).trim();
      patch[field] = v || null;
    }
  }
  const updated = storage.updateCompany(req.params.id, patch as never);
  if (!updated) return res.status(404).json({ message: "Company not found" });
  res.json(updated);
});

api.delete("/companies/:id", requireAdmin, (req, res) => {
  const ok = storage.deleteCompany(req.params.id);
  if (!ok) return res.status(404).json({ message: "Company not found" });
  res.json({ ok: true });
});

api.post("/companies/merge", requireAdmin, (req, res) => {
  const { source_id, target_id } = req.body || {};
  if (!source_id || !target_id) return res.status(400).json({ message: "source_id and target_id required" });
  if (source_id === target_id) return res.status(400).json({ message: "Cannot merge a company into itself" });
  const merged = storage.mergeCompanies(String(source_id), String(target_id));
  if (!merged) return res.status(404).json({ message: "Company not found" });
  res.json(merged);
});

// ============ Imports / exports ============

api.post("/companies/import", requireAdmin, (req, res) => {
  const { rows, updateExisting } = req.body || {};
  if (!Array.isArray(rows)) return res.status(400).json({ message: "rows must be an array" });
  res.json(importCompanies(rows, !!updateExisting));
});

api.post("/jobs/import", requireAdmin, (req, res) => {
  const { rows, updateExisting, createMissingCompanies } = req.body || {};
  if (!Array.isArray(rows)) return res.status(400).json({ message: "rows must be an array" });
  res.json(importJobs(rows, !!updateExisting, createMissingCompanies !== false));
});

function sendWorkbook(res: import("express").Response) {
  const buffer = buildExportWorkbook();
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${EXPORT_FILENAME}"`);
  res.send(buffer);
}

api.get("/export.xlsx", requireAdmin, (_req, res) => sendWorkbook(res));
api.get("/export-token.xlsx", requireAdmin, (_req, res) => sendWorkbook(res));

// ============ AI extraction ============

api.post("/extract-from-url", requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkRate(`extract:${req.adminId}`, 100, 60 * 60 * 1000)) {
    return res.status(429).json({ message: "Extraction rate limit reached. Try again later." });
  }
  const url = String((req.body || {}).url || "").trim();
  if (!url) return res.status(400).json({ message: "url is required" });
  const guard = await ssrfGuard(url, { httpsOnly: true });
  if (!guard.ok) return res.status(400).json({ message: guard.reason });
  const { data, warnings } = await extractFromUrl(url);
  res.json({ ...data, warnings });
});

api.post("/extract-from-text", requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkRate(`extract:${req.adminId}`, 100, 60 * 60 * 1000)) {
    return res.status(429).json({ message: "Extraction rate limit reached. Try again later." });
  }
  const text = String((req.body || {}).text || "");
  const sourceUrl = (req.body || {}).sourceUrl ? String(req.body.sourceUrl) : null;
  if (text.trim().length < 20) {
    return res.status(400).json({ message: "text must be at least 20 characters" });
  }
  const result = await extractFromText(text, sourceUrl);
  res.json(result);
});

// ============ Link checker ============

api.post("/check-links", requireAdmin, async (req, res) => {
  const body = req.body || {};
  const batchSize = Number.isFinite(Number(body.batchSize)) && Number(body.batchSize) > 0 ? Number(body.batchSize) : 10;
  const offset = Number.isFinite(Number(body.offset)) && Number(body.offset) >= 0 ? Number(body.offset) : 0;
  const jobIds = Array.isArray(body.jobIds) ? body.jobIds.map(String) : undefined;
  const result = await checkLinksBatch(batchSize, offset, jobIds);
  res.json(result);
});
