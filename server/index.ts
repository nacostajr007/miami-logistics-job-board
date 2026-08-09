import express from "express";
import path from "path";
import fs from "fs";
import { api } from "./routes";
import { bootstrapAdmin, bootstrapRecoveryKey } from "./auth";
import { seedCompaniesIfEmpty } from "./seed";
import * as storage from "./storage";

const app = express();
app.use(express.json({ limit: "5mb" }));

app.use("/api", api);

const PORT = Number(process.env.PORT || 5000);

async function main() {
  await bootstrapAdmin();
  await bootstrapRecoveryKey();
  seedCompaniesIfEmpty();
  storage.purgeExpiredSessions();

  if (process.env.NODE_ENV === "development") {
    // Vite dev middleware — serves index.html and admin.html with HMR.
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "mpa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist/public");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("/admin", (_req, res) => res.sendFile(path.join(distDir, "admin.html")));
      app.get("/auth", (_req, res) => res.sendFile(path.join(distDir, "admin.html")));
      app.get("*", (req, res, next) => {
        if (req.path.startsWith("/api")) return next();
        res.sendFile(path.join(distDir, "index.html"));
      });
    } else {
      console.warn("[server] dist/public not found — run `npm run build` first for production.");
    }
  }

  app.listen(PORT, () => {
    console.log(`[server] Listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
