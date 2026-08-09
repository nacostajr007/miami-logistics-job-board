import { randomUUID } from "crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "./db";
import {
  admins,
  companies,
  jobs,
  sessions,
  settings,
  type Admin,
  type Company,
  type Job,
  type JobWithCompany,
} from "../shared/schema";

const now = () => new Date();

// ---------- Companies ----------

export function listCompanies(): Company[] {
  return db.select().from(companies).all();
}

export function getCompany(id: string): Company | undefined {
  return db.select().from(companies).where(eq(companies.id, id)).get();
}

export function createCompany(data: {
  company_name: string;
  industry?: string | null;
  city?: string | null;
  state?: string | null;
  careers_url?: string | null;
  notes?: string | null;
}): Company {
  const t = now();
  const row = {
    id: randomUUID(),
    company_name: data.company_name,
    industry: data.industry ?? null,
    city: data.city ?? null,
    state: data.state ?? null,
    careers_url: data.careers_url ?? null,
    notes: data.notes ?? null,
    created_at: t,
    updated_at: t,
  };
  db.insert(companies).values(row).run();
  return getCompany(row.id)!;
}

export function updateCompany(
  id: string,
  data: Partial<Omit<Company, "id" | "created_at" | "updated_at">>,
): Company | undefined {
  const existing = getCompany(id);
  if (!existing) return undefined;
  db.update(companies)
    .set({ ...data, updated_at: now() })
    .where(eq(companies.id, id))
    .run();
  return getCompany(id);
}

export function deleteCompany(id: string): boolean {
  const existing = getCompany(id);
  if (!existing) return false;
  // Cascade: delete all jobs belonging to this company too.
  db.delete(jobs).where(eq(jobs.company_id, id)).run();
  db.delete(companies).where(eq(companies.id, id)).run();
  return true;
}

export function mergeCompanies(sourceId: string, targetId: string): Company | undefined {
  const source = getCompany(sourceId);
  const target = getCompany(targetId);
  if (!source || !target) return undefined;
  // Reassign all of source's jobs to target.
  db.update(jobs)
    .set({ company_id: targetId, updated_at: now() })
    .where(eq(jobs.company_id, sourceId))
    .run();
  // For any nullable field where target's value is empty, copy source's value.
  const patch: Record<string, string | null> = {};
  for (const field of ["industry", "city", "state", "careers_url", "notes"] as const) {
    if (!target[field] && source[field]) patch[field] = source[field];
  }
  if (Object.keys(patch).length) {
    db.update(companies)
      .set({ ...patch, updated_at: now() })
      .where(eq(companies.id, targetId))
      .run();
  }
  db.delete(companies).where(eq(companies.id, sourceId)).run();
  return getCompany(targetId);
}

export function countCompanies(): number {
  const r = db.select({ c: sql<number>`count(*)` }).from(companies).get();
  return r?.c ?? 0;
}

// ---------- Jobs ----------

export function listJobs(filters?: {
  status?: string;
  category?: string;
  q?: string;
  limit?: number;
}): JobWithCompany[] {
  const rows = db
    .select({
      job: jobs,
      company_name: companies.company_name,
      company_city: companies.city,
    })
    .from(jobs)
    .leftJoin(companies, eq(jobs.company_id, companies.id))
    .all();

  let result = rows.map((r) => ({
    ...r.job,
    company_name: r.company_name,
    company_city: r.company_city,
  }));

  if (filters?.status && filters.status !== "All") {
    result = result.filter((j) => j.status === filters.status);
  }
  if (filters?.category && filters.category !== "All") {
    result = result.filter((j) => j.category === filters.category);
  }
  if (filters?.q) {
    const q = filters.q.toLowerCase();
    result = result.filter(
      (j) =>
        j.job_title.toLowerCase().includes(q) ||
        (j.company_name || "").toLowerCase().includes(q),
    );
  }
  const limit = filters?.limit ?? 5000;
  return result.slice(0, limit);
}

export function getJob(id: string): JobWithCompany | undefined {
  const r = db
    .select({
      job: jobs,
      company_name: companies.company_name,
      company_city: companies.city,
    })
    .from(jobs)
    .leftJoin(companies, eq(jobs.company_id, companies.id))
    .where(eq(jobs.id, id))
    .get();
  if (!r) return undefined;
  return { ...r.job, company_name: r.company_name, company_city: r.company_city };
}

export function createJob(data: {
  company_id: string;
  job_title: string;
  job_url?: string | null;
  location?: string | null;
  job_type?: string | null;
  category?: string | null;
  salary_range?: string | null;
  notes?: string | null;
  status?: string | null;
}): JobWithCompany {
  const t = now();
  const status = data.status || "Unknown";
  const row = {
    id: randomUUID(),
    company_id: data.company_id,
    job_title: data.job_title,
    job_url: data.job_url ?? null,
    location: data.location ?? null,
    job_type: data.job_type ?? null,
    category: data.category ?? null,
    salary_range: data.salary_range ?? null,
    notes: data.notes ?? null,
    status,
    last_checked_at: null as Date | null,
    last_status_change_at: null as Date | null,
    created_at: t,
    updated_at: t,
  };
  db.insert(jobs).values(row).run();
  return getJob(row.id)!;
}

export function updateJob(
  id: string,
  data: Partial<Omit<Job, "id" | "created_at" | "updated_at">>,
): JobWithCompany | undefined {
  const existing = getJob(id);
  if (!existing) return undefined;
  const patch: Record<string, unknown> = { ...data, updated_at: now() };
  if (data.status !== undefined && data.status !== existing.status) {
    patch.last_status_change_at = now();
  }
  db.update(jobs).set(patch).where(eq(jobs.id, id)).run();
  return getJob(id);
}

export function deleteJob(id: string): boolean {
  const existing = db.select().from(jobs).where(eq(jobs.id, id)).get();
  if (!existing) return false;
  db.delete(jobs).where(eq(jobs.id, id)).run();
  return true;
}

// ---------- Admins ----------

export function getAdminByEmail(email: string): Admin | undefined {
  return db
    .select()
    .from(admins)
    .where(sql`lower(${admins.email}) = lower(${email})`)
    .get();
}

export function getAdminById(id: string): Admin | undefined {
  return db.select().from(admins).where(eq(admins.id, id)).get();
}

export function upsertAdmin(email: string, passwordHash: string): Admin {
  const existing = getAdminByEmail(email);
  if (existing) {
    db.update(admins)
      .set({ password_hash: passwordHash })
      .where(eq(admins.id, existing.id))
      .run();
    return getAdminById(existing.id)!;
  }
  const row = {
    id: randomUUID(),
    email,
    password_hash: passwordHash,
    created_at: now(),
  };
  db.insert(admins).values(row).run();
  return getAdminById(row.id)!;
}

export function setAdminPassword(adminId: string, passwordHash: string): void {
  db.update(admins).set({ password_hash: passwordHash }).where(eq(admins.id, adminId)).run();
}

// ---------- Sessions ----------

export function createSession(token: string, adminId: string, email: string, expiresAt: Date) {
  db.insert(sessions)
    .values({ token, admin_id: adminId, email, expires_at: expiresAt, created_at: now() })
    .run();
}

export function getSession(token: string) {
  const s = db.select().from(sessions).where(eq(sessions.token, token)).get();
  if (!s) return undefined;
  if (s.expires_at.getTime() < Date.now()) {
    db.delete(sessions).where(eq(sessions.token, token)).run();
    return undefined;
  }
  return s;
}

export function deleteSession(token: string) {
  db.delete(sessions).where(eq(sessions.token, token)).run();
}

export function deleteAllSessionsForAdmin(adminId: string) {
  db.delete(sessions).where(eq(sessions.admin_id, adminId)).run();
}

export function purgeExpiredSessions() {
  db.delete(sessions).where(lt(sessions.expires_at, now())).run();
}

// ---------- Settings ----------

export function getSetting(key: string): string | null {
  const r = db.select().from(settings).where(eq(settings.key, key)).get();
  return r?.value ?? null;
}

export function setSetting(key: string, value: string | null) {
  const existing = db.select().from(settings).where(eq(settings.key, key)).get();
  if (existing) {
    db.update(settings).set({ value }).where(eq(settings.key, key)).run();
  } else {
    db.insert(settings).values({ key, value }).run();
  }
}
