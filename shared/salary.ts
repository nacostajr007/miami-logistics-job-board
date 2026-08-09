// Salary parsing for pay filtering/sorting.

export const HOURS_PER_YEAR = 2080; // 40 hours × 52 weeks

export interface ParsedSalary {
  minAnnual: number | null;
  maxAnnual: number | null;
  minHourly: number | null;
  maxHourly: number | null;
}

const EMPTY: ParsedSalary = {
  minAnnual: null,
  maxAnnual: null,
  minHourly: null,
  maxHourly: null,
};

/**
 * Extract numeric tokens from free-text salary ranges; a trailing k/K
 * multiplies by 1000. Values ≤ 200 are treated as hourly unless the text
 * explicitly labels them annual/salary; larger values are annual.
 */
export function parseSalaryValue(rawText: string | null | undefined): ParsedSalary {
  if (!rawText) return { ...EMPTY };
  const text = String(rawText);
  const tokenRe = /(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*([kK])?/g;
  const values: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(text)) !== null) {
    let value = parseFloat(m[1].replace(/,/g, ""));
    if (Number.isNaN(value)) continue;
    if (m[2]) value *= 1000;
    values.push(value);
  }
  if (!values.length) return { ...EMPTY };

  const explicitAnnual = /\b(annual(ly)?|per\s*year|a\s*year|yearly|salary|\/\s*yr|\/\s*year|per\s*annum)\b/i.test(
    text,
  );

  const hourlyValues: number[] = [];
  const annualValues: number[] = [];
  for (const v of values) {
    if (v <= 200 && !explicitAnnual) hourlyValues.push(v);
    else annualValues.push(v);
  }

  let minHourly: number | null = null;
  let maxHourly: number | null = null;
  let minAnnual: number | null = null;
  let maxAnnual: number | null = null;

  if (hourlyValues.length) {
    minHourly = Math.min(...hourlyValues);
    maxHourly = Math.max(...hourlyValues);
    minAnnual = minHourly * HOURS_PER_YEAR;
    maxAnnual = maxHourly * HOURS_PER_YEAR;
  }
  if (annualValues.length) {
    const aMin = Math.min(...annualValues);
    const aMax = Math.max(...annualValues);
    minAnnual = minAnnual == null ? aMin : Math.min(minAnnual, aMin);
    maxAnnual = maxAnnual == null ? aMax : Math.max(maxAnnual, aMax);
    const hMin = aMin / HOURS_PER_YEAR;
    const hMax = aMax / HOURS_PER_YEAR;
    minHourly = minHourly == null ? hMin : Math.min(minHourly, hMin);
    maxHourly = maxHourly == null ? hMax : Math.max(maxHourly, hMax);
  }

  return { minAnnual, maxAnnual, minHourly, maxHourly };
}
