// Fixed enums and guard lists shared by server and client.

export const JOB_CATEGORIES = [
  "Office",
  "Warehouse",
  "Driver/CDL",
  "Diesel Tech",
  "MRO",
  "Retail",
  "Sales",
  "Internships",
  "Entry-Level",
  "Management",
] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];

export const JOB_TYPES = [
  "Full-time",
  "Part-time",
  "Contract",
  "Internship",
  "Temporary",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = ["Active", "Expired", "Unknown"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const SUPPORT_EMAIL = "nacosta1@mdc.edu";

/**
 * Banned employers mechanism. The list is intentionally EMPTY right now —
 * the mechanism is preserved so it can be repopulated later.
 * Note: ProLogistix was banned in an earlier version and has been explicitly
 * un-banned; do not add it back here.
 */
export const BANNED_EMPLOYERS: string[] = [];

function normalizeForBanCheck(name: string): string {
  return (name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isBannedEmployer(name: string | null | undefined): boolean {
  if (!name) return false;
  const norm = normalizeForBanCheck(name);
  if (!norm) return false;
  return BANNED_EMPLOYERS.some((b) => normalizeForBanCheck(b) === norm);
}

/** Matches values that are effectively "no value". */
export const PLACEHOLDER_RE =
  /^\s*(unknown(\s+position)?|not\s*specified|n\/?a|none|null|undefined|tbd|tba)\s*$/i;

export function isPlaceholderValue(value: string | null | undefined): boolean {
  if (value == null) return false;
  return PLACEHOLDER_RE.test(value);
}

/** Job titles too generic to accept without additional review. */
export const GENERIC_TITLES = new Set([
  "sales",
  "it",
  "warehouse",
  "not specified",
  "unknown position",
  "unknown",
]);

export function isGenericTitle(title: string | null | undefined): boolean {
  if (!title) return false;
  return GENERIC_TITLES.has(title.trim().toLowerCase());
}

/** Case-insensitively normalize a value against an enum list; null if no match. */
export function normalizeEnumValue<T extends readonly string[]>(
  value: string | null | undefined,
  allowed: T,
): T[number] | null {
  if (!value) return null;
  const lower = String(value).trim().toLowerCase();
  for (const item of allowed) {
    if (item.toLowerCase() === lower) return item;
  }
  return null;
}
