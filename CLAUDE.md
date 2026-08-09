# Miami Logistics Job Board — guidance for Claude Code

Full-stack app: Express API + SQLite (better-sqlite3, WAL) + Drizzle ORM on the server; two
independent Vite/React/TypeScript front-end entries (public `index.html`, admin `admin.html`) with
Tailwind + shadcn/ui and wouter hash routing. See `README.md` for product behavior and `DEPLOY.md`
for hosting.

## Commands

- `npm run dev` — dev server with Vite middleware/HMR on :5000
- `npm run build` — builds both entries into `dist/public`
- `npm start` — production server (serves `dist/public` + `/api`)
- `npm run check` — TypeScript type-check (no emit)

## Layout

- `shared/` — modules used by BOTH server and client: schema (Drizzle + Zod), enums/guards
  (`constants.ts`), safe-URL handling (`urlSafety.ts`), company-name normalization/matching
  (`companyName.ts`), `jobUrlKey.ts` dedup keys, salary parsing, the Miami-Dade/Broward location
  gate, and the deterministic text parser. Never duplicate this logic inline elsewhere.
- `server/` — Express routes, auth/sessions/rate limiting, imports/exports (xlsx), the expired-link
  checker, SSRF-guarded AI extraction (Anthropic SDK, optional).
- `client/src/pages/public/` — the public board. `client/src/pages/admin/` — auth + 7 admin tabs.
- `client/src/components/ui/` — shadcn-style primitives; keep `rounded-sm`, flat-shadow styling.

## Invariants (do not break)

- Exact copy strings, enum lists (10 categories / 5 types / 3 statuses), and error messages are
  contractual — especially `Job URL must start with http://, https://, or mailto:` and the 409
  duplicate-company message format.
- Job URL inputs stay `type="text"` (mailto support); validation is app logic only.
- `BANNED_EMPLOYERS` stays an empty list with the mechanism intact; ProLogistix must remain allowed.
- The requisition-ID path regex in `shared/jobUrlKey.ts` must stay anchored (AerSale/Workday
  collision fix).
- Import caps at 500 rows; import path defaults status to `Active` (schema default stays `Unknown`).
- `POST /api/jobs/bulk` accepts both flat and nested `updates` bodies; nested wins.
- Admin bearer token lives in memory only (no localStorage). Env secrets apply via SHA-256
  fingerprint gating — never blindly reapply on restart.
- The link checker's location-gate failure DELETES the job row (hard purge), and never marks
  mailto: jobs expired.
- Every admin error toast strips a leading `"{status}: "` prefix; every rendered job link goes
  through `safeHref()`.
- Keep `data-testid` attributes on interactive elements ({element-type}-{context}[-{id}]).

## Verifying changes

Type-check, build, then boot the server (`ADMIN_PASSWORD=... PORT=5001 npm start`) and exercise the
affected endpoints; the seed creates 7 companies and zero jobs on an empty database.
