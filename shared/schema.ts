import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { z } from "zod";
import { validateOptionalJobUrl } from "./urlSafety";

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(),
  company_name: text("company_name").notNull(),
  industry: text("industry"),
  city: text("city"),
  state: text("state"),
  careers_url: text("careers_url"),
  notes: text("notes"),
  created_at: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updated_at: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    company_id: text("company_id")
      .notNull()
      .references(() => companies.id),
    job_title: text("job_title").notNull(),
    job_url: text("job_url"),
    location: text("location"),
    job_type: text("job_type"),
    category: text("category"),
    salary_range: text("salary_range"),
    notes: text("notes"),
    status: text("status").notNull().default("Unknown"),
    last_checked_at: integer("last_checked_at", { mode: "timestamp_ms" }),
    last_status_change_at: integer("last_status_change_at", { mode: "timestamp_ms" }),
    created_at: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updated_at: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("jobs_company_id_idx").on(table.company_id),
    index("jobs_status_idx").on(table.status),
  ],
);

export const admins = sqliteTable("admins", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  password_hash: text("password_hash").notNull(),
  created_at: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  admin_id: text("admin_id")
    .notNull()
    .references(() => admins.id),
  email: text("email").notNull(),
  expires_at: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  created_at: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value"),
});

export type Company = typeof companies.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type Admin = typeof admins.$inferSelect;
export type Session = typeof sessions.$inferSelect;

export type JobWithCompany = Job & {
  company_name: string | null;
  company_city: string | null;
};

const optionalText = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (v == null ? null : String(v)));

export const insertCompanySchema = z.object({
  company_name: z.string().min(1),
  industry: optionalText.optional(),
  city: optionalText.optional(),
  state: optionalText.optional(),
  careers_url: optionalText.optional(),
  notes: optionalText.optional(),
});
export type InsertCompany = z.infer<typeof insertCompanySchema>;

export const insertJobSchema = z.object({
  company_id: z.string().min(1),
  job_title: z.string().min(1),
  job_url: optionalText.optional().superRefine((v, ctx) => {
    const res = validateOptionalJobUrl(v ?? "");
    if (!res.ok) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: res.error });
    }
  }),
  location: optionalText.optional(),
  job_type: optionalText.optional(),
  category: optionalText.optional(),
  salary_range: optionalText.optional(),
  notes: optionalText.optional(),
  status: optionalText.optional(),
});
export type InsertJob = z.infer<typeof insertJobSchema>;
