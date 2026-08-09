# Deploying Miami Logistics Job Board

The app is a single Node process (Express serves both the API and the built static site) plus a
SQLite database file. Any host that runs a Docker container **with a persistent disk** works.
The included `Dockerfile` handles everything; the database is written to `DATA_DIR` (`/data` in
the container), which must be a mounted volume so your jobs/companies survive restarts and deploys.

Set these environment variables on whichever host you pick:

| Variable | Required | Value |
|---|---|---|
| `ADMIN_PASSWORD` | recommended | Your admin sign-in password (otherwise a random one is printed to the deploy logs on first boot). |
| `RECOVERY_KEY` | optional | Pre-shared recovery key, format `XXXX-XXXX-XXXX-XXXX`. |
| `ANTHROPIC_API_KEY` | optional | Enables AI extraction in Add by Link; the app works fine without it. |
| `ADMIN_EMAIL` | optional | Defaults to `nick@tdlx.org`. |

---

## Option A — Render (easiest dashboard flow)

1. Push this folder to a GitHub repo (private is fine).
2. In [render.com](https://render.com): **New + → Blueprint**, pick the repo. Render reads
   `render.yaml` and pre-configures the Docker service and the 1 GB disk mounted at `/data`.
3. When prompted, fill in `ADMIN_PASSWORD` (and optionally `RECOVERY_KEY`, `ANTHROPIC_API_KEY`).
4. Deploy. Your site is live at `https://miami-logistics-job-board.onrender.com` (public board at
   `/`, admin at `/admin.html`).

Note: persistent disks require a paid instance (Starter, ~$7/mo). The free tier has no disk, so
the database would reset on every deploy/restart — don't use it for this app.

## Option B — Fly.io (CLI)

```bash
fly launch --copy-config --no-deploy     # uses the included fly.toml; pick your app name
fly volumes create data --region mia --size 1
fly secrets set ADMIN_PASSWORD='your-password' RECOVERY_KEY='XXXX-XXXX-XXXX-XXXX'
fly deploy
```

Live at `https://<app-name>.fly.dev`.

## Option C — Railway

1. Push to GitHub, then in [railway.app](https://railway.app): **New Project → Deploy from GitHub
   repo**. Railway detects the Dockerfile automatically.
2. In the service settings: add a **Volume** mounted at `/data`, and set the environment variables
   above (`DATA_DIR=/data` is already set by the Dockerfile).
3. Under Settings → Networking, click **Generate Domain** to get your public URL.

---

## After first deploy

1. Open `https://<your-url>/admin.html`, sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` (or the
   generated password from the deploy logs if you didn't set one).
2. Change the password from the admin header, and generate a Recovery Key (save it — shown once).
3. The 7 seed companies are already there; add jobs via Add Job, Add by Link, or Excel import.

To use a custom domain, add it in your host's dashboard and point DNS at it per their instructions —
no app changes needed (the site is same-origin: one service serves both the site and `/api`).
