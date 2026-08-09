// Company name normalization & duplicate matching.

const COMPANY_SUFFIXES = [
  "inc",
  "incorporated",
  "llc",
  "l.l.c",
  "ltd",
  "limited",
  "corp",
  "corporation",
  "co",
  "company",
  "companies",
  "holdings",
  "holding",
  "group",
  "plc",
  "sa",
  "srl",
  "gmbh",
  "ag",
  "na",
  "n.a",
  "usa",
  "careers",
  "career",
  "jobs",
];

/**
 * lowercase → strip trailing parenthetical → "&" → " and " → strip common
 * suffixes as whole trailing tokens → strip remaining non-alphanumerics.
 */
export function normalizeCompanyName(name: string | null | undefined): string {
  if (!name) return "";
  let s = name.toLowerCase().trim();
  // strip a trailing parenthetical, e.g. "(USA)"
  s = s.replace(/\s*\([^)]*\)\s*$/, "");
  s = s.replace(/&/g, " and ");
  // strip suffixes as whole trailing tokens (may be several, e.g. "co inc")
  let tokens = s.split(/[\s,.]+/).filter(Boolean);
  while (tokens.length > 1) {
    const last = tokens[tokens.length - 1].replace(/[^a-z0-9.]/g, "");
    const bare = last.replace(/\.+$/, "");
    if (COMPANY_SUFFIXES.includes(bare) || COMPANY_SUFFIXES.includes(last)) {
      tokens.pop();
    } else {
      break;
    }
  }
  s = tokens.join(" ");
  return s.replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
}

/** normalizeCompanyName plus removal of all whitespace — dedup dictionary key. */
export function companyNameKey(name: string | null | undefined): string {
  return normalizeCompanyName(name).replace(/\s+/g, "");
}

/** Hostname with a leading "www." stripped. */
export function getUrlHost(url: string | null | undefined): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

const TWO_PART_TLDS = new Set([
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "me.uk",
  "net.uk",
  "com.au",
  "net.au",
  "org.au",
  "com.br",
  "com.mx",
  "com.ar",
  "com.co",
  "com.pe",
  "com.ve",
  "co.jp",
  "co.kr",
  "co.in",
  "co.nz",
  "co.za",
  "com.sg",
  "com.hk",
  "com.tw",
  "com.cn",
]);

/** Registrable "base" domain — example.co.uk → "example", not "co". */
export function getRegistrableBase(host: string | null | undefined): string {
  if (!host) return "";
  const parts = host.toLowerCase().replace(/^www\./, "").split(".").filter(Boolean);
  if (parts.length < 2) return parts[0] || "";
  const lastTwo = parts.slice(-2).join(".");
  if (TWO_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts[parts.length - 3];
  }
  return parts[parts.length - 2];
}

export type CompanyLike = {
  id: string;
  company_name: string;
  careers_url?: string | null;
};

export type CompanyMatchReason = "exact" | "normalized" | "host" | "base-token";

export function findCompanyMatch<T extends CompanyLike>(
  candidate: { company_name?: string | null; careers_url?: string | null },
  existingCompanies: T[],
): { match: T; reason: CompanyMatchReason } | null {
  const name = (candidate.company_name || "").trim();
  const url = (candidate.careers_url || "").trim();

  // 1. exact company_name string match (case-insensitive)
  if (name) {
    const lower = name.toLowerCase();
    const exact = existingCompanies.find(
      (c) => c.company_name.trim().toLowerCase() === lower,
    );
    if (exact) return { match: exact, reason: "exact" };
  }

  // 2. normalized-name match
  if (name) {
    const key = companyNameKey(name);
    if (key) {
      const norm = existingCompanies.find((c) => companyNameKey(c.company_name) === key);
      if (norm) return { match: norm, reason: "normalized" };
    }
  }

  // 3. careers-URL hostname match
  if (url) {
    const host = getUrlHost(url);
    if (host) {
      const byHost = existingCompanies.find(
        (c) => c.careers_url && getUrlHost(c.careers_url) === host,
      );
      if (byHost) return { match: byHost, reason: "host" };
    }
  }

  // 4. registrable-base token overlap (shared base token must be ≥ 4 chars)
  if (url) {
    const base = getRegistrableBase(getUrlHost(url));
    if (base && base.length >= 4) {
      const byBase = existingCompanies.find((c) => {
        if (!c.careers_url) return false;
        const otherBase = getRegistrableBase(getUrlHost(c.careers_url));
        return otherBase.length >= 4 && otherBase === base;
      });
      if (byBase) return { match: byBase, reason: "base-token" };
    }
  }

  return null;
}
