import * as storage from "./storage";

const SEED_COMPANIES = [
  {
    company_name: "Eagle Transport",
    industry: "Logistics",
    city: "Miami",
    state: "FL",
    careers_url: "https://www.eagletransportcorp.com/florida",
  },
  {
    company_name: "Fastenal",
    industry: "Distribution",
    city: "Miami",
    state: "FL",
    careers_url: "https://jobs.fastenal.com/jobs?zip=Miami,%20FL&distance=25",
  },
  {
    company_name: "Office Depot",
    industry: "Retail",
    city: "Miami",
    state: "FL",
    careers_url: "https://careers.officedepot.com/search/jobs/in/miami",
  },
  {
    company_name: "VSE Aviation",
    industry: "Aviation",
    city: "Miami",
    state: "FL",
    careers_url:
      "https://www.paycomonline.net/v4/ats/web.php/portal/7FAD41E489F0E4DB4546880755BB9E49/career-page",
  },
  {
    company_name: "Seaboard Marine",
    industry: "Shipping",
    city: "Miami",
    state: "FL",
    careers_url: "https://www.seaboardmarine.com/careers/",
  },
  {
    company_name: "MD Turbines",
    industry: "Aviation",
    city: "Miami",
    state: "FL",
    careers_url: "https://mdturbines.com/careers/",
  },
  {
    company_name: "King Ocean",
    industry: "Shipping",
    city: "Miami",
    state: "FL",
    careers_url: "https://www.kingocean.com/careers",
  },
];

/** Seed the 7 companies only if the companies table is completely empty. No demo jobs. */
export function seedCompaniesIfEmpty(): void {
  if (storage.countCompanies() > 0) return;
  for (const c of SEED_COMPANIES) {
    storage.createCompany(c);
  }
  console.log(`[bootstrap] Seeded ${SEED_COMPANIES.length} companies`);
}
