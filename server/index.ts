import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

const args = process.argv.slice(2).filter((arg) => arg !== "--");

const { values } = parseArgs({
  args,
  options: {
    port: { type: "string", short: "p" },
    host: { type: "string", short: "h" }
  },
  strict: false,
  allowPositionals: true
});

const PORT = Number(values.port || process.env.PORT) || 5173;
const HOST = (values.host as string) || process.env.HOST || "0.0.0.0";
const DIST_DIR = resolve(import.meta.dirname, "..", "dist");

const app = express();

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));

  // Return 404 for missing static assets instead of falling back to index.html.
  app.use("/assets", (_req, res) => {
    res.status(404).type("text").send("Asset not found");
  });

  app.get("/{*splat}", (_req, res) => {
    res.sendFile(resolve(DIST_DIR, "index.html"));
  });
} else {
  app.get("/{*splat}", (_req, res) => {
    res.status(503).type("text").send("dist/ not found. Run `npm run build` in the project root first.");
  });
}

const server = app.listen(PORT, HOST, () => {
  console.log(`Goodz-Web3D static server running at http://${HOST}:${PORT}`);
  if (existsSync(DIST_DIR)) {
    console.log(`Serving static files from: ${DIST_DIR}`);
  } else {
    console.warn(`Warning: ${DIST_DIR} does not exist yet. Run 'npm run build' first.`);
  }
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Error: port ${PORT} is already in use. Specify another port via --port <port>.`);
    process.exit(1);
  }
  console.error("Failed to start server:", err);
  process.exit(1);
});
