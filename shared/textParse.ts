// Local, deterministic parser for pasted job-posting text.
// Shared by the admin "Add by Link → From Text" tab and the server's
// extract-from-text fallback.

export interface ParsedText {
  job_title: string | null;
  company_name: string | null;
  location: string | null;
  job_type: string | null;
  salary_range: string | null;
  job_url: string | null;
  description: string | null;
}

const LABEL_PREFIX_RE = /^\s*(title|company|location|type|job\s*type|pay|salary)\s*:\s*/i;

export function parseStructuredText(text: string): ParsedText {
  const result: ParsedText = {
    job_title: null,
    company_name: null,
    location: null,
    job_type: null,
    salary_range: null,
    job_url: null,
    description: null,
  };
  const rawLines = (text || "").split(/\r?\n/);

  // Label-based extraction: lines beginning with Title:, Company:, Location:,
  // Type:/Job Type:, Pay:/Salary:, Url: (case-insensitive, optional
  // whitespace around the colon).
  let foundLabels = false;
  const unlabeled: string[] = [];
  for (const line of rawLines) {
    const m = line.match(/^\s*(title|company|location|type|job\s*type|pay|salary|url)\s*:\s*(.*)$/i);
    if (m && m[2].trim()) {
      foundLabels = true;
      const label = m[1].toLowerCase().replace(/\s+/g, " ");
      const value = m[2].trim();
      if (label === "title" && !result.job_title) result.job_title = value;
      else if (label === "company" && !result.company_name) result.company_name = value;
      else if (label === "location" && !result.location) result.location = value;
      else if ((label === "type" || label === "job type") && !result.job_type) result.job_type = value;
      else if ((label === "pay" || label === "salary") && !result.salary_range) result.salary_range = value;
      else if (label === "url" && !result.job_url) result.job_url = value;
    } else {
      unlabeled.push(line);
    }
  }
  if (foundLabels) {
    const rest = unlabeled.join("\n").trim();
    if (rest) result.description = rest;
    return result;
  }

  // Strictly positional fallback: line 1 = title, line 2 = company,
  // line 3 = location, line 4 = job type, blank line, remainder = notes.
  const clean = (line: string) => line.replace(LABEL_PREFIX_RE, "").trim();
  const lines = rawLines.map((l) => l.trim());
  const nonEmptyIdx: number[] = [];
  for (let i = 0; i < lines.length; i++) if (lines[i]) nonEmptyIdx.push(i);
  if (!nonEmptyIdx.length) return result;

  const [i1, i2, i3, i4] = nonEmptyIdx;
  if (i1 !== undefined) result.job_title = clean(lines[i1]) || null;
  if (i2 !== undefined) result.company_name = clean(lines[i2]) || null;
  if (i3 !== undefined) result.location = clean(lines[i3]) || null;
  if (i4 !== undefined) result.job_type = clean(lines[i4]) || null;
  const lastUsed = [i1, i2, i3, i4].filter((x) => x !== undefined).pop();
  if (lastUsed !== undefined) {
    const rest = rawLines
      .slice(lastUsed + 1)
      .join("\n")
      .trim();
    if (rest) result.description = rest;
  }
  return result;
}
