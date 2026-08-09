import * as storage from "./storage";
import {
  JOB_CATEGORIES,
  JOB_STATUSES,
  JOB_TYPES,
  isBannedEmployer,
  isGenericTitle,
  normalizeEnumValue,
} from "../shared/constants";
import { validateOptionalJobUrl } from "../shared/urlSafety";

export const IMPORT_ROW_CAP = 500;

export type RowOutcome = "created" | "updated" | "skipped" | "error";

export interface ImportRowResult {
  index: number;
  outcome: RowOutcome;
  message?: string;
}

export interface ImportSummary {
  results: ImportRowResult[];
  created: number;
  updated: number;
  skipped: number;
  errored: number;
}

function summarize(results: ImportRowResult[]): ImportSummary {
  return {
    results,
    created: results.filter((r) => r.outcome === "created").length,
    updated: results.filter((r) => r.outcome === "updated").length,
    skipped: results.filter((r) => r.outcome === "skipped").length,
    errored: results.filter((r) => r.outcome === "error").length,
  };
}

const str = (v: unknown): string => (v == null ? "" : String(v).trim());

// ---------- Company import ----------

export function importCompanies(rows: Record<string, unknown>[], updateExisting: boolean): ImportSummary {
  const results: ImportRowResult[] = [];
  const limited = rows.slice(0, IMPORT_ROW_CAP);

  for (let i = 0; i < limited.length; i++) {
    const row = limited[i];
    const name = str(row.company_name);
    if (!name) {
      results.push({ index: i, outcome: "error", message: "Missing company name" });
      continue;
    }
    if (isBannedEmployer(name)) {
      results.push({ index: i, outcome: "error", message: "Banned employer" });
      continue;
    }
    // Exact, case-insensitive company-name match only.
    const existing = storage
      .listCompanies()
      .find((c) => c.company_name.trim().toLowerCase() === name.toLowerCase());
    const fields = {
      industry: str(row.industry) || null,
      city: str(row.city) || null,
      state: str(row.state) || null,
      careers_url: str(row.careers_url) || null,
      notes: str(row.notes) || null,
    };
    if (existing) {
      if (updateExisting) {
        storage.updateCompany(existing.id, {
          company_name: name,
          ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v != null)),
        });
        results.push({ index: i, outcome: "updated" });
      } else {
        results.push({ index: i, outcome: "skipped", message: "Company already exists" });
      }
      continue;
    }
    storage.createCompany({ company_name: name, ...fields });
    results.push({ index: i, outcome: "created" });
  }
  return summarize(results);
}

// ---------- Job import ----------

export function importJobs(
  rows: Record<string, unknown>[],
  updateExisting: boolean,
  createMissingCompanies: boolean,
): ImportSummary {
  const results: ImportRowResult[] = [];
  const limited = rows.slice(0, IMPORT_ROW_CAP);

  for (let i = 0; i < limited.length; i++) {
    const row = limited[i];
    const title = str(row.job_title);
    const companyName = str(row.company);
    if (!title || !companyName) {
      results.push({ index: i, outcome: "error", message: "Missing job title or company" });
      continue;
    }
    if (isBannedEmployer(companyName)) {
      results.push({ index: i, outcome: "error", message: "Banned employer" });
      continue;
    }
    if (isGenericTitle(title)) {
      results.push({ index: i, outcome: "error", message: "Job title too generic" });
      continue;
    }

    const urlCheck = validateOptionalJobUrl(str(row.job_url));
    if (!urlCheck.ok) {
      results.push({ index: i, outcome: "error", message: urlCheck.error });
      continue;
    }
    const jobUrl = urlCheck.value || null;

    // Resolve company by exact, case-insensitive name.
    let company = storage
      .listCompanies()
      .find((c) => c.company_name.trim().toLowerCase() === companyName.toLowerCase());
    if (!company) {
      if (createMissingCompanies === false) {
        results.push({ index: i, outcome: "error", message: `Company not found: ${companyName}` });
        continue;
      }
      company = storage.createCompany({
        company_name: companyName,
        industry: str(row.industry) || null,
        city: str(row.city) || null,
        state: str(row.state) || null,
        careers_url: str(row.careers_url) || null,
      });
    }

    const jobType = normalizeEnumValue(str(row.job_type), JOB_TYPES);
    const category = normalizeEnumValue(str(row.category), JOB_CATEGORIES);
    // Import path defaults new rows to Active.
    const status = normalizeEnumValue(str(row.status), JOB_STATUSES) ?? "Active";

    const fields = {
      job_url: jobUrl,
      location: str(row.location) || null,
      job_type: jobType,
      category,
      salary_range: str(row.salary_range) || null,
      notes: str(row.notes) || null,
      status,
    };

    // Duplicate: same company AND (same URL OR same case-insensitive title).
    const existing = storage
      .listJobs({ status: "All" })
      .find(
        (j) =>
          j.company_id === company!.id &&
          ((jobUrl && j.job_url && j.job_url.trim() === jobUrl) ||
            j.job_title.trim().toLowerCase() === title.toLowerCase()),
      );

    if (existing) {
      if (updateExisting) {
        storage.updateJob(existing.id, { job_title: title, ...fields } as never);
        results.push({ index: i, outcome: "updated" });
      } else {
        results.push({ index: i, outcome: "skipped", message: "Duplicate job" });
      }
      continue;
    }

    storage.createJob({ company_id: company.id, job_title: title, ...fields });
    results.push({ index: i, outcome: "created" });
  }
  return summarize(results);
}
