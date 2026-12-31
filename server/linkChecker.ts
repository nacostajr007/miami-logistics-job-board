import * as storage from "./storage";
import { ssrfGuard } from "./extraction";
import { checkLocation } from "../shared/location";
import type { JobWithCompany } from "../shared/schema";

// ---------- Multi-job exception companies ----------

export const MULTI_JOB_EXCEPTIONS = [
  "seaboard marine",
  "md turbines",
  "king ocean",
  "almax",
  "cargo express",
  "comexi",
  "ameriworld",
  "primetran",
  "triton",
  "falcon",
  "source furniture",
];

export function isMultiJobExceptionCompany(companyName: string | null | undefined): boolean {
  if (!companyName) return false;
  const lower = companyName.toLowerCase();
  return MULTI_JOB_EXCEPTIONS.some((e) => lower.includes(e));
}

// ---------- Careers-search/listing-page URL patterns ----------

export const CAREERS_SEARCH_PATTERNS: RegExp[] = [
  /\/search(\/|$|\?)/i,
  /\/jobs\/search/i,
  /\/careers?\/?(\?|$)/i,
  /\/careers?\/search/i,
  /\/job-search/i,
  /\/search-jobs/i,
  /\/results?(\/|$|\?)/i,
  /\/openings?\/?(\?|$)/i,
  /\/opportunities\/?(\?|$)/i,
  /\/positions\/?(\?|$)/i,
  /\/browse/i,
  /\/listings?\/?(\?|$)/i,
  /distance=\d+/i,
  /[?&]zip=/i,
];

export function looksLikeCareersSearchPage(url: string): boolean {
  return CAREERS_SEARCH_PATTERNS.some((re) => re.test(url));
}

// ---------- Closed phrases (flat list) ----------

export const CLOSED_PHRASES: string[] = [
  // Closed variants
  "this job posting is closed",
  "this job is closed",
  "this position has been closed",
  "this position is closed",
  "this opportunity is closed",
  "this opportunity has been closed",
  "this vacancy is closed",
  "this vacancy has been closed",
  "this job has been closed",
  "this opening has been closed",
  "this opening is closed",
  "this listing is closed",
  "this listing has been closed",
  "this job post is closed",
  "this job post has been closed",
  "this role has been closed",
  "this role is closed",
  "this requisition has been closed",
  "this requisition is closed",
  "this job listing has been closed",
  "this job listing is closed",
  "position closed",
  "job closed",
  "listing closed",
  "posting closed",
  "role closed",
  "vacancy closed",
  "requisition closed",
  "opening closed",
  "opportunity closed",
  // Applications closed
  "applications are closed",
  "applications closed",
  "application is closed",
  "applications have closed",
  "application period has closed",
  "the application period is closed",
  "we are no longer accepting applications",
  "no longer accepting applications",
  "we are not currently accepting applications",
  "not currently accepting applications",
  "we are not accepting applications at this time",
  "applications are no longer being accepted",
  // No longer available
  "this job is no longer available",
  "job no longer available",
  "position no longer available",
  "this position is no longer available",
  "posting is no longer available",
  "this posting is no longer available",
  "this opportunity is no longer available",
  "opportunity no longer available",
  "this vacancy is no longer available",
  "this role is no longer available",
  "role is no longer available",
  "this listing is no longer available",
  "listing no longer available",
  "sorry, this job is no longer available",
  "sorry, this position is no longer available",
  "sorry, this posting is no longer available",
  "unfortunately this position is no longer available",
  // Filled
  "this position has been filled",
  "position has been filled",
  "this role has been filled",
  "role has been filled",
  "this job has been filled",
  "job has been filled",
  "we've filled this position",
  "we have filled this position",
  "this position is now filled",
  "the position has been filled",
  "this vacancy has been filled",
  // Expired
  "this opportunity has expired",
  "opportunity has expired",
  "this posting has expired",
  "posting has expired",
  "job has expired",
  "this job has expired",
  "listing has expired",
  "this listing has expired",
  "requisition has expired",
  "this requisition has expired",
  "job posting expired",
  "this job posting has expired",
  "the posting has expired",
  "this vacancy has expired",
  "vacancy has expired",
  "this role has expired",
  "this position has expired",
  "position has expired",
  "expired posting",
  "posting expired",
  // Removed
  "this job posting has been removed",
  "job posting has been removed",
  "this posting has been removed",
  "posting has been removed",
  "this listing has been removed",
  "listing has been removed",
  "this job has been removed",
  "job has been removed",
  "this position has been removed",
  "this vacancy has been removed",
  // Recruitment / hiring closed
  "recruitment for this position has closed",
  "recruitment closed",
  "recruitment has closed",
  "recruitment for this role has closed",
  "hiring for this position has closed",
  "hiring closed",
  "hiring has closed",
  "we are no longer hiring for this position",
  "this position is no longer being hired",
  // No longer open
  "this role is no longer open",
  "role is no longer open",
  "this position is no longer open",
  "position is no longer open",
  "this job is no longer open",
  "job is no longer open",
  "this opening is no longer open",
  "this vacancy is no longer open",
  "this requisition is no longer open",
  "no longer open",
  // Withdrawn / cancelled
  "this position has been withdrawn",
  "this posting has been withdrawn",
  "this job has been cancelled",
  "this position has been cancelled",
  "this posting has been cancelled",
  "this job has been canceled",
  "this position has been canceled",
  // Generic error / not found (soft-404 careers pages)
  "the job you are looking for is no longer available",
  "the position you are looking for is no longer available",
  "this job may have expired",
  "the job posting you are looking for cannot be found",
  "we couldn't find that job",
  "we could not find that job",
  "job not found",
  "position not found",
  "posting not found",
  "this job order has been filled or closed",
  "this requisition is not currently active",
  "this job is currently inactive",
  "this posting is inactive",
];

export function findClosedPhrase(body: string): string | null {
  const lower = body.toLowerCase();
  for (const phrase of CLOSED_PHRASES) {
    if (lower.includes(phrase)) return phrase;
  }
  return null;
}

// ---------- Fetch helpers ----------

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  maxBytes: number,
): Promise<{ status: number; body: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MiamiLogisticsJobBoard/1.0)" },
    });
    const text = await res.text();
    return { status: res.status, body: text.slice(0, maxBytes) };
  } finally {
    clearTimeout(timer);
  }
}

// Only these statuses prove a posting is gone. Anything else ≥ 400 (401/403 bot walls, 429 rate
// limits, 5xx outages) says nothing about the job, and an "Expired" result deletes the row.
const GONE_STATUSES = new Set([404, 410]);
const RATE_LIMIT_RETRY_MS = 3000;

/** GET that waits and retries once when the site rate-limits us. */
async function getPage(url: string, maxBytes: number): Promise<{ status: number; body: string }> {
  const res = await fetchWithTimeout(url, 15000, maxBytes);
  if (res.status !== 429) return res;
  await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_RETRY_MS));
  return fetchWithTimeout(url, 15000, maxBytes);
}

// ---------- Per-job check ----------

export type CheckOutcome = "active" | "expired" | "deleted" | "skipped" | "error";

export interface CheckResult {
  jobId: string;
  jobTitle: string;
  companyName: string;
  outcome: CheckOutcome;
  detail: string;
}

export async function checkOneJob(job: JobWithCompany): Promise<CheckResult> {
  const base = {
    jobId: job.id,
    jobTitle: job.job_title,
    companyName: job.company_name || "",
  };

  const markStatus = (status: string, outcome: CheckOutcome, detail: string): CheckResult => {
    // Closed/dead postings are purged, not kept as "Expired" rows.
    if (status === "Expired") {
      storage.deleteJob(job.id);
      return { ...base, outcome: "deleted", detail };
    }
    storage.updateJob(job.id, { status, last_checked_at: new Date() } as never);
    return { ...base, outcome, detail };
  };

  // Leaves the job's current status alone: the check was inconclusive.
  const couldNotCheck = (detail: string): CheckResult => {
    storage.updateJob(job.id, { last_checked_at: new Date() } as never);
    return { ...base, outcome: "error", detail };
  };

  const httpFailure = (status: number): CheckResult =>
    GONE_STATUSES.has(status)
      ? markStatus("Expired", "expired", `HTTP ${status}`)
      : couldNotCheck(`Could not check: HTTP ${status}`);

  // 1. Missing/empty job_url
  if (!job.job_url || !job.job_url.trim()) {
    return markStatus("Expired", "expired", "Missing job URL");
  }
  const url = job.job_url.trim();

  // 2. mailto: — skip entirely
  if (/^mailto:/i.test(url)) {
    storage.updateJob(job.id, { last_checked_at: new Date() } as never);
    return { ...base, outcome: "skipped", detail: "mailto: URL — skipped" };
  }

  // 3. Multi-job-exception company
  if (isMultiJobExceptionCompany(job.company_name)) {
    try {
      const guard = await ssrfGuard(url, { httpsOnly: false });
      if (!guard.ok) throw new Error(guard.reason);
      const res = await getPage(url, 500 * 1024);
      if (res.status >= 400) {
        return httpFailure(res.status);
      }
      const needle = job.job_title.toLowerCase().replace(/\s+/g, " ").trim();
      const haystack = res.body.toLowerCase().replace(/\s+/g, " ");
      if (haystack.includes(needle)) {
        return markStatus("Active", "active", "Live and open");
      }
      return markStatus("Expired", "expired", "Title no longer listed on shared careers page");
    } catch (err) {
      return couldNotCheck(`Fetch failed: ${(err as Error).message}`);
    }
  }

  // 4. Careers search/listing page
  if (looksLikeCareersSearchPage(url)) {
    return markStatus(
      "Expired",
      "expired",
      "URL is a careers search/listing page, not a specific job posting",
    );
  }

  // 5. SSRF guard
  const guard = await ssrfGuard(url, { httpsOnly: false });
  if (!guard.ok) {
    return couldNotCheck(`Fetch blocked: ${guard.reason}`);
  }

  // 6. GET the page. No HEAD first: some careers sites answer HEAD with 403/404 for live postings.
  let status = 0;
  let body = "";
  try {
    const get = await getPage(url, 50 * 1024);
    status = get.status;
    body = get.body;
  } catch (err) {
    return couldNotCheck(`Fetch failed: ${(err as Error).message}`);
  }

  // 7. HTTP status ≥ 400
  if (status >= 400) {
    return httpFailure(status);
  }

  // 8. Closed-phrase scan
  const phrase = findClosedPhrase(body);
  if (phrase) {
    return markStatus("Expired", "expired", `Closed phrase: "${phrase}"`);
  }

  // 9. Location gate — hard purge for out-of-area jobs
  if (job.location && job.location.trim() && !checkLocation(job.location)) {
    storage.deleteJob(job.id);
    return { ...base, outcome: "deleted", detail: "Location outside Miami-Dade/Broward" };
  }

  // 10. Live
  return markStatus("Active", "active", "Live and open");
}

// ---------- Batch driver ----------

export async function checkLinksBatch(
  batchSize = 10,
  offset = 0,
  jobIds?: string[],
): Promise<{
  results: CheckResult[];
  processed: number;
  total: number;
  hasMore: boolean;
  nextOffset: number;
}> {
  let jobList = storage.listJobs({ status: "All" });
  if (jobIds && jobIds.length) {
    const idSet = new Set(jobIds);
    jobList = jobList.filter((j) => idSet.has(j.id));
  }
  const total = jobList.length;
  const batch = jobList.slice(offset, offset + batchSize);
  const results: CheckResult[] = [];
  for (const job of batch) {
    results.push(await checkOneJob(job));
  }
  // Deleted rows shift every later job up in the list, so advance only past the
  // jobs that still exist; otherwise the next batch silently skips jobs.
  const deletedCount = results.filter((r) => r.outcome === "deleted").length;
  const nextOffset = offset + batch.length - deletedCount;
  const remaining = total - deletedCount;
  return {
    results,
    processed: batch.length,
    total: remaining,
    hasMore: nextOffset < remaining,
    nextOffset,
  };
}
