// Miami-Dade / Broward location gate.

const ALLOWED_CITIES = [
  "miami-dade",
  "doral",
  "hialeah",
  "medley",
  "miami gardens",
  "portmiami",
  "port of miami",
  "homestead",
  "aventura",
  "sweetwater",
  "kendall",
  "cutler bay",
  "north miami",
  "miami beach",
  "coral gables",
  "opa-locka",
  "opa locka",
  "davie",
  "miramar",
  "hollywood",
  "pompano beach",
  "sunrise",
  "pembroke pines",
  "coral springs",
  "plantation",
  "weston",
  "tamarac",
  "oakland park",
  "lauderhill",
  "deerfield beach",
  "dania beach",
  "hallandale",
  "cooper city",
  "lauderdale lakes",
];

const BROAD_ALLOWED = ["remote", "miami", "fort lauderdale", "ft lauderdale", "ft. lauderdale"];

/**
 * Returns true when the location passes the Miami-Dade/Broward gate.
 * A null/empty location always passes.
 */
export function checkLocation(locationText: string | null | undefined): boolean {
  if (!locationText || !locationText.trim()) return true;
  const lower = locationText.toLowerCase();

  // Explicit rejection: Miamisburg, Ohio is not Miami.
  if (lower.includes("miamisburg")) return false;

  // ZIP code gate: any 5-digit ZIP present must start with 331.
  const zipMatch = lower.match(/\b(\d{5})(?:-\d{4})?\b/);
  if (zipMatch && !zipMatch[1].startsWith("331")) return false;

  for (const city of ALLOWED_CITIES) {
    if (lower.includes(city)) return true;
  }
  for (const broad of BROAD_ALLOWED) {
    if (lower.includes(broad)) return true;
  }
  return false;
}
