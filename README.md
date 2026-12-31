# Miami Logistics Job Board

A public job board listing verified logistics, warehouse, driver, office, and related jobs across
Miami-Dade and Broward, sourced only from employer career pages — a Miami Dade College School of
Global Business & Prologis Community Workforce Initiative (CWI). Includes a separate,
password-protected admin panel for managing companies and jobs, Excel imports/exports, AI-assisted
job entry, bulk editing, outreach message generation (email + WhatsApp), and dead-link detection.

Stack: Express + Vite + React + TypeScript + Tailwind CSS + shadcn/ui (Radix primitives) +
Drizzle ORM + better-sqlite3 (WAL mode).

## Quick start

```bash
npm install
npm run build      # builds both entry points (index.html + admin.html) into dist/public
npm start          # production server on http://localhost:5000
```

For development with Vite HMR:

```bash
npm run dev
```

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default `5000`). |
| `DATA_DIR` | Directory for the SQLite database (default `./data`). |
| `ADMIN_EMAIL` | Admin account email (default `nick@tdlx.org`). |
| `ADMIN_PASSWORD` | Admin password. Applied via SHA-256 fingerprint gating: a redeploy with the same value never clobbers an in-app password change; changing the env value does take effect. If unset on first run, a random password is generated and printed to the console once. |
| `RECOVERY_KEY` | Optional pre-shared recovery key (`XXXX-XXXX-XXXX-XXXX`), fingerprint-gated the same way. Can also be generated from the admin header. |
| `ANTHROPIC_API_KEY` | Optional. Enables AI extraction on the Add by Link tab. Without it the app degrades gracefully to deterministic parsers — everything still works. |
| `ANTHROPIC_MODEL` | Optional model override (default `claude-sonnet-4-5`). |

## Surfaces

- **Public board** — `/` (hash-routed `#/`). Fetches all Active jobs once; category chips, A–Z
  filter, search, 7 sort options, hourly/annual pay filter — all client-side. JSON-LD JobPosting
  markup per card.
- **Admin panel** — `/admin.html` (separate build entry, `noindex,nofollow`, disallowed in
  `robots.txt`). Login only, no sign-up. Bearer-token sessions (7-day expiry, server-side store),
  held in memory only — a hard refresh requires re-login. Seven tabs: Jobs, Companies, Add by Link,
  Bulk Editor, Email Generator, WhatsApp, Expired Link Checker.

## First run

On startup the server bootstraps the admin account and recovery key (fingerprint-gated), and — only
if the companies table is empty — seeds the 7 partner companies (Eagle Transport, Fastenal, Office
Depot, VSE Aviation, Seaboard Marine, MD Turbines, King Ocean). No demo jobs are seeded; the board
starts empty and is populated through the admin tools.

## Notes

- Job URLs accept `http://`, `https://`, or `mailto:` and are validated by application logic (all
  URL inputs are `type="text"`, not `type="url"`). Anything else is rejected with
  `Job URL must start with http://, https://, or mailto:`.
- The banned-employers mechanism is present but the list is intentionally empty (ProLogistix is
  explicitly allowed).
- The link checker's closed-phrase list reproduces the spec's list verbatim. The enumerated list in
  the spec contains 139 phrases (its "141" count claim is internally inconsistent with its own
  itemized list); the verbatim list was kept.
- The link checker treats only HTTP 404 and 410 as proof a posting is gone. Other failures (401/403,
  429 after one retry, 5xx, network errors) are reported as "error" and leave the job unchanged.
- SSRF protection (DNS-resolving, private/loopback/link-local rejection) guards both AI extraction
  and the link checker. Extraction input is https-only; the link checker also allows http job pages.
- Rate limits: login 20/15min/IP, reset 10/15min/IP, extraction 100/hr/admin, default 100/hr. The
  limiter is in-memory and per-key; back it with Redis (same keys/limits) if deploying multiple
  instances.
- The hero banner and partner logos ship as locally-generated SVG placeholder artwork; swap the
  files in `client/src/assets/` for the real PortMiami photograph and official MDC/Prologis logos
  when you have licensed assets.
