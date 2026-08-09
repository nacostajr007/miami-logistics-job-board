// Safe URL handling shared by server API and admin/public UI.

export const SAFE_SCHEME_RE = /^(https?:\/\/|mailto:)/i;

/** Non-URL placeholder text that sometimes ends up in a URL field. */
export const URL_PLACEHOLDER_RE =
  /^\s*(not\s*specified|unknown|n\/?a|none|null|undefined|tbd|tba|see\s*description)\s*$/i;

export function isSafeJobUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (URL_PLACEHOLDER_RE.test(trimmed)) return false;
  return SAFE_SCHEME_RE.test(trimmed);
}

/** Returns the URL unchanged if safe, otherwise the literal "#". */
export function safeHref(url: string | null | undefined): string {
  return isSafeJobUrl(url) ? (url as string).trim() : "#";
}

export const JOB_URL_ERROR_MESSAGE =
  "Job URL must start with http://, https://, or mailto:";

/**
 * Normalizes an optional job URL:
 * - "" for empty input
 * - "" for placeholder-matching input
 * - "" for a bare scheme with nothing after it
 * - "" for anything failing the safe-scheme check
 * - otherwise the URL as-is
 *
 * Callers that need to reject (rather than blank) unsafe values should use
 * `validateOptionalJobUrl` below.
 */
export function normalizeOptionalJobUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (URL_PLACEHOLDER_RE.test(trimmed)) return "";
  if (/^(https?:\/\/|mailto:)$/i.test(trimmed)) return "";
  if (!SAFE_SCHEME_RE.test(trimmed)) return "";
  return trimmed;
}

/**
 * API-facing validation: a non-empty, non-placeholder value that isn't a safe
 * URL is an error; placeholders/empties normalize to "".
 * Returns { ok: true, value } or { ok: false, error }.
 */
export function validateOptionalJobUrl(
  url: string | null | undefined,
): { ok: true; value: string } | { ok: false; error: string } {
  if (!url) return { ok: true, value: "" };
  const trimmed = url.trim();
  if (!trimmed) return { ok: true, value: "" };
  if (URL_PLACEHOLDER_RE.test(trimmed)) return { ok: true, value: "" };
  if (/^(https?:\/\/|mailto:)$/i.test(trimmed)) return { ok: true, value: "" };
  if (!SAFE_SCHEME_RE.test(trimmed)) {
    return { ok: false, error: JOB_URL_ERROR_MESSAGE };
  }
  return { ok: true, value: trimmed };
}
