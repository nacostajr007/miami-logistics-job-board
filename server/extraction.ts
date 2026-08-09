import dns from "dns/promises";
import net from "net";
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  isBannedEmployer,
  normalizeEnumValue,
} from "../shared/constants";
import { getRegistrableBase, getUrlHost } from "../shared/companyName";
import { parseStructuredText } from "../shared/textParse";

export interface ExtractedJob {
  job_title: string | null;
  company_name: string | null;
  location: string | null;
  job_type: string | null;
  category: string | null;
  salary_range: string | null;
  description: string | null;
  job_url: string | null;
}

const EMPTY_EXTRACTED: ExtractedJob = {
  job_title: null,
  company_name: null,
  location: null,
  job_type: null,
  category: null,
  salary_range: null,
  description: null,
  job_url: null,
};

// ---------- SSRF guard ----------

function ipIsPrivate(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  if (lower === "::1") return true;
  if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb"))
    return true; // fe80::/10
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // fc00::/7 (includes fd00::/8)
  // IPv4-mapped IPv6
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return ipIsPrivate(mapped[1]);
  return false;
}

/**
 * SSRF guard shared by AI extraction and the link checker.
 * `httpsOnly` is true for extraction input (https-only); the link checker
 * separately allows http:// job pages.
 */
export async function ssrfGuard(
  url: string,
  opts: { httpsOnly: boolean },
): Promise<{ ok: true } | { ok: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: "Invalid URL" };
  }
  if (opts.httpsOnly) {
    if (parsed.protocol !== "https:") return { ok: false, reason: "Only https:// URLs can be fetched" };
  } else if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: "Only http(s) URLs can be fetched" };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost")) {
    return { ok: false, reason: "Blocked host" };
  }
  if (net.isIP(host)) {
    if (ipIsPrivate(host)) return { ok: false, reason: "Blocked IP range" };
    return { ok: true };
  }
  try {
    const results = await dns.lookup(host, { all: true });
    for (const r of results) {
      if (ipIsPrivate(r.address)) return { ok: false, reason: "Blocked IP range" };
    }
  } catch {
    return { ok: false, reason: "DNS resolution failed" };
  }
  return { ok: true };
}

// ---------- Page fetch & cleanup ----------

export function stripHtml(html: string): string {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const entities: Record<string, string> = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&apos;": "'",
    "&nbsp;": " ",
    "&mdash;": "—",
    "&ndash;": "–",
    "&rsquo;": "'",
    "&lsquo;": "'",
    "&rdquo;": "”",
    "&ldquo;": "“",
  };
  text = text.replace(/&[a-z#0-9]+;/gi, (m) => {
    if (entities[m.toLowerCase()]) return entities[m.toLowerCase()];
    const num = m.match(/^&#(\d+);$/);
    if (num) return String.fromCharCode(parseInt(num[1], 10));
    const hex = m.match(/^&#x([0-9a-f]+);$/i);
    if (hex) return String.fromCharCode(parseInt(hex[1], 16));
    return " ";
  });
  return text.replace(/\s+/g, " ").trim();
}

export async function fetchPage(url: string, maxBytes = 40 * 1024): Promise<{ html: string; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MiamiLogisticsJobBoard/1.0)" },
    });
    const raw = await res.text();
    const html = raw.slice(0, 500 * 1024);
    const text = stripHtml(html).slice(0, maxBytes);
    return { html, text };
  } finally {
    clearTimeout(timer);
  }
}

const GENERIC_TITLE_CHROME = new Set([
  "careers",
  "jobs",
  "home",
  "search",
  "openings",
  "opportunities",
  "apply",
  "job details",
]);

export function titleHeuristic(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return null;
  const raw = stripHtml(m[1]);
  if (!raw) return null;
  const fragments = raw
    .split(/\s*[|\-–:]\s*/)
    .map((f) => f.trim())
    .filter(Boolean);
  for (const frag of fragments) {
    if (!GENERIC_TITLE_CHROME.has(frag.toLowerCase())) return frag;
  }
  return null;
}

// ---------- Coercion & company guard ----------

export function coerceExtracted(raw: unknown): ExtractedJob {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown): string | null => {
    if (typeof v !== "string") return null;
    const t = v.trim();
    return t || null;
  };
  return {
    job_title: str(obj.job_title),
    company_name: str(obj.company_name),
    location: str(obj.location),
    job_type: normalizeEnumValue(str(obj.job_type), JOB_TYPES),
    category: normalizeEnumValue(str(obj.category), JOB_CATEGORIES),
    salary_range: str(obj.salary_range),
    description: str(obj.description),
    job_url: str(obj.job_url),
  };
}

function hostBaseName(url: string | null | undefined): string | null {
  if (!url) return null;
  const base = getRegistrableBase(getUrlHost(url));
  return base || null;
}

export function applyCompanyGuard(extracted: ExtractedJob, sourceUrl: string | null): ExtractedJob {
  const result = { ...extracted };
  const hostBase = hostBaseName(sourceUrl);

  if (result.company_name && isBannedEmployer(result.company_name)) {
    result.company_name = null;
  }
  if (!result.company_name) {
    result.company_name = hostBase;
    return result;
  }
  if (hostBase) {
    const guess = result.company_name.toLowerCase().replace(/[^a-z0-9]/g, "");
    const base = hostBase.toLowerCase().replace(/[^a-z0-9]/g, "");
    const overlap = guess.includes(base) || base.includes(guess);
    if (!overlap && guess && base) {
      // No substring overlap at all — prefer the host-derived name.
      result.company_name = hostBase;
    }
  }
  return result;
}

// ---------- LLM call ----------

const SYSTEM_PROMPT = `You extract structured job posting data. Return ONLY a JSON object with exactly these 8 keys: "job_title", "company_name", "location", "job_type", "category", "salary_range", "description", "job_url". Use null for anything not present.
"job_type" must be one of: ${JOB_TYPES.join(", ")} (or null).
"category" must be one of: ${JOB_CATEGORIES.join(", ")} (or null).
Do not wrap the JSON in markdown fences or add commentary.`;

async function callLLM(userContent: string): Promise<ExtractedJob> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("No ANTHROPIC_API_KEY configured");
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userContent }],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") throw new Error("No text in LLM response");
  let jsonText = textBlock.text.trim();
  const fence = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) jsonText = fence[1].trim();
  const firstBrace = jsonText.indexOf("{");
  const lastBrace = jsonText.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    jsonText = jsonText.slice(firstBrace, lastBrace + 1);
  }
  return coerceExtracted(JSON.parse(jsonText));
}

// ---------- Deterministic text parse (shared with the admin UI) ----------

export function deterministicTextParse(text: string): ExtractedJob {
  const parsed = parseStructuredText(text);
  return {
    job_title: parsed.job_title,
    company_name: parsed.company_name,
    location: parsed.location,
    job_type: parsed.job_type,
    category: null,
    salary_range: parsed.salary_range,
    description: parsed.description,
    job_url: parsed.job_url,
  };
}

// ---------- Public extraction functions ----------

export async function extractFromUrl(url: string): Promise<{ data: ExtractedJob; warnings: string[] }> {
  const warnings: string[] = [];
  let html = "";
  let text = "";
  try {
    const page = await fetchPage(url);
    html = page.html;
    text = page.text;
  } catch (err) {
    warnings.push("Could not fetch the page — returning URL-derived fields only.");
  }

  if (text) {
    try {
      const llm = await callLLM(
        `Extract the job posting from this page text (source URL: ${url}):\n\n${text}`,
      );
      const guarded = applyCompanyGuard(llm, url);
      if (!guarded.job_url) guarded.job_url = url;
      return { data: guarded, warnings };
    } catch {
      warnings.push("AI unavailable — used deterministic parser");
    }
  }

  // Deterministic fallback: page <title> heuristic + URL host base name.
  const fallback: ExtractedJob = { ...EMPTY_EXTRACTED };
  fallback.job_title = html ? titleHeuristic(html) : null;
  fallback.company_name = hostBaseName(url);
  fallback.job_url = url;
  return { data: fallback, warnings };
}

export async function extractFromText(
  text: string,
  sourceUrl?: string | null,
): Promise<{ data: ExtractedJob; warnings: string[] }> {
  const warnings: string[] = [];
  const local = deterministicTextParse(text);

  let llm: ExtractedJob = { ...EMPTY_EXTRACTED };
  try {
    llm = await callLLM(
      `Extract the job posting from this raw text${sourceUrl ? ` (source URL: ${sourceUrl})` : ""}:\n\n${text.slice(0, 40 * 1024)}`,
    );
  } catch {
    warnings.push("AI unavailable — used deterministic parser");
  }

  // Merge: for each field, the first non-empty value wins — local first.
  const merged: ExtractedJob = { ...EMPTY_EXTRACTED };
  for (const key of Object.keys(merged) as (keyof ExtractedJob)[]) {
    merged[key] = local[key] || llm[key] || null;
  }
  merged.job_type = normalizeEnumValue(merged.job_type, JOB_TYPES) ?? merged.job_type;
  merged.category = normalizeEnumValue(merged.category, JOB_CATEGORIES);
  if (!merged.job_url && sourceUrl) merged.job_url = sourceUrl;
  return { data: merged, warnings };
}
