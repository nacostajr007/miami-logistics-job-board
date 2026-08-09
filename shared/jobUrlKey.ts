// Canonical job-URL deduplication key.
import { getRegistrableBase, getUrlHost } from "./companyName";

/** Tracking parameters to strip (utm_*, trk*, pk_*, mc_*, at_* handled by prefix). */
const TRACKING_PARAMS = new Set([
  "gh_src",
  "src",
  "source",
  "mkt_tok",
  "ref",
  "referrer",
  "ref_src",
  "fbclid",
  "gclid",
  "yclid",
  "msclkid",
  "igshid",
  "_hsenc",
  "_hsmi",
  "cid",
]);

function isTrackingParam(name: string): boolean {
  const n = name.toLowerCase();
  if (TRACKING_PARAMS.has(n)) return true;
  if (n.startsWith("utm_")) return true;
  if (n.startsWith("trk")) return true;
  if (n.startsWith("pk_")) return true;
  if (n.startsWith("mc_")) return true;
  if (n.startsWith("at_")) return true;
  return false;
}

/** ID-parameter priority order — first one found wins. */
const ID_PARAMS = [
  "jobid",
  "job_id",
  "job",
  "requisitionid",
  "requisition_id",
  "req",
  "reqid",
  "postingid",
  "posting_id",
  "posting",
  "vacancyid",
  "vacancy_id",
  "id",
];

/**
 * Anchored requisition-ID path regex. Must remain anchored to path/query
 * boundaries — tightened to fix a real collision bug on AerSale's Workday
 * postings where unrelated jobs shared a raw numeric substring.
 */
const REQ_ID_PATH_RE = /(?:^|[\/_\-.])(req[-_]?\d+|r[-_]?\d{4,})(?=$|[\/_\-.?])/i;

/** If the URL's final path segment is one of these, it can't be a dedup ID alone. */
const GENERIC_LAST_SEGMENTS = new Set([
  "jobdetail.ftl",
  "jobdetails.ftl",
  "requisition.ftl",
  "apply",
  "apply.html",
  "apply.aspx",
  "index",
  "index.html",
  "index.htm",
  "index.aspx",
  "default.aspx",
  "default.htm",
  "default.html",
  "openings",
  "opportunities",
  "positions",
  "careers",
  "career",
  "jobs",
  "job",
  "search",
  "results",
  "listing",
  "listings",
  "home",
  "main",
]);

export function jobUrlKey(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  // 1. mailto: — usable only when a subject= distinguishes it
  if (/^mailto:/i.test(trimmed)) {
    const rest = trimmed.slice("mailto:".length);
    const qIndex = rest.indexOf("?");
    const address = (qIndex >= 0 ? rest.slice(0, qIndex) : rest).toLowerCase();
    const queryString = qIndex >= 0 ? rest.slice(qIndex + 1) : "";
    if (/(?:^|&)subject=/i.test(queryString)) {
      return `mailto::${address}::${queryString}`;
    }
    return "";
  }

  // 2. any other non-http(s) scheme → no key
  if (!/^https?:\/\//i.test(trimmed)) return "";

  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return "";
  }

  const base = getRegistrableBase(getUrlHost(trimmed));

  // 3. strip tracking parameters
  const params = new URLSearchParams(u.search);
  for (const name of Array.from(params.keys())) {
    if (isTrackingParam(name)) params.delete(name);
  }

  // 4. ID-parameter priority list
  const paramLookup = new Map<string, string>();
  for (const [k, v] of params.entries()) {
    const lk = k.toLowerCase();
    if (!paramLookup.has(lk)) paramLookup.set(lk, v);
  }
  for (const idParam of ID_PARAMS) {
    const v = paramLookup.get(idParam);
    if (v && v.trim()) {
      return `${base}::${v.trim().toLowerCase()}`;
    }
  }

  // 5. anchored requisition-ID path regex
  const path = u.pathname;
  const reqMatch = path.match(REQ_ID_PATH_RE);
  if (reqMatch) {
    return `${base}::${reqMatch[1].toLowerCase()}`;
  }

  // 6. last path segment fallback
  const segments = path.split("/").filter(Boolean);
  const last = segments.length ? segments[segments.length - 1] : "";
  if (last) {
    const lower = last.toLowerCase();
    if (!GENERIC_LAST_SEGMENTS.has(lower)) {
      const hasDigit = /\d/.test(lower);
      const isMixedAlnum = /[a-z]/.test(lower) && /\d/.test(lower);
      if ((hasDigit && lower.length > 6) || isMixedAlnum) {
        return `${base}::${lower}`;
      }
    }
  }

  // no usable ID
  return "";
}
