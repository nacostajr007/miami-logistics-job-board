import * as XLSX from "xlsx";

export const JOB_HEADER_ALIASES: Record<string, string> = {
  jobtitle: "job_title",
  title: "job_title",
  position: "job_title",
  role: "job_title",
  company: "company",
  companyname: "company",
  employer: "company",
  joburl: "job_url",
  url: "job_url",
  link: "job_url",
  applyurl: "job_url",
  applicationurl: "job_url",
  location: "location",
  city: "location",
  category: "category",
  jobtype: "job_type",
  type: "job_type",
  employmenttype: "job_type",
  salaryrange: "salary_range",
  salary: "salary_range",
  pay: "salary_range",
  payrange: "salary_range",
  wage: "salary_range",
  status: "status",
  notes: "notes",
  note: "notes",
};

export const COMPANY_HEADER_ALIASES: Record<string, string> = {
  companyname: "company_name",
  company: "company_name",
  name: "company_name",
  employer: "company_name",
  industry: "industry",
  sector: "industry",
  city: "city",
  state: "state",
  careersurl: "careers_url",
  careerspageurl: "careers_url",
  careerpageurl: "careers_url",
  careerspage: "careers_url",
  careerpage: "careers_url",
  url: "careers_url",
  website: "careers_url",
  link: "careers_url",
  notes: "notes",
  note: "notes",
};

export function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Parse an uploaded workbook file. If `preferredSheet` is given and a sheet
 * with that name exists (case-insensitive), use it; otherwise the first sheet.
 * Headers are normalized (lowercase, strip non-alphanumerics) and matched
 * against the alias map; unrecognized columns are dropped.
 */
export async function parseWorkbookRows(
  file: File,
  aliases: Record<string, string>,
  preferredSheet?: string,
): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  let sheetName = wb.SheetNames[0];
  if (preferredSheet) {
    const found = wb.SheetNames.find((n) => n.toLowerCase() === preferredSheet.toLowerCase());
    if (found) sheetName = found;
  }
  const sheet = wb.Sheets[sheetName];
  if (!sheet) return [];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  return raw.map((row) => {
    const mapped: Record<string, string> = {};
    for (const [header, value] of Object.entries(row)) {
      const canonical = aliases[normalizeHeader(header)];
      if (canonical && mapped[canonical] === undefined) {
        mapped[canonical] = value == null ? "" : String(value).trim();
      }
    }
    return mapped;
  });
}
