import * as XLSX from "xlsx";
import * as storage from "./storage";

export const EXPORT_FILENAME = "miami-logistics-backup.xlsx";

export function buildExportWorkbook(): Buffer {
  const companies = storage.listCompanies();
  const jobs = storage.listJobs({ status: "All" });

  const companyRows = companies.map((c) => ({
    "Company Name": c.company_name,
    Industry: c.industry ?? "",
    City: c.city ?? "",
    State: c.state ?? "",
    "Careers URL": c.careers_url ?? "",
    Notes: c.notes ?? "",
  }));

  const jobRows = jobs.map((j) => ({
    "Job Title": j.job_title,
    Company: j.company_name ?? "",
    Location: j.location ?? "",
    Category: j.category ?? "",
    "Job Type": j.job_type ?? "",
    "Salary Range": j.salary_range ?? "",
    Status: j.status,
    "Job URL": j.job_url ?? "",
    Notes: j.notes ?? "",
  }));

  const wb = XLSX.utils.book_new();
  const companySheet = XLSX.utils.json_to_sheet(companyRows, {
    header: ["Company Name", "Industry", "City", "State", "Careers URL", "Notes"],
  });
  const jobSheet = XLSX.utils.json_to_sheet(jobRows, {
    header: [
      "Job Title",
      "Company",
      "Location",
      "Category",
      "Job Type",
      "Salary Range",
      "Status",
      "Job URL",
      "Notes",
    ],
  });
  XLSX.utils.book_append_sheet(wb, companySheet, "Companies");
  XLSX.utils.book_append_sheet(wb, jobSheet, "Jobs");

  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
