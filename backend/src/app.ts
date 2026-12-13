import express from "express";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { env } from "./config";
import { cors, errorHandler, notFound } from "./middleware";
import { apiRouter } from "./routes";
import { serveMetadata } from "./routes/metadata";

/**
 * Build the Express app. Importing this module does not start a server;
 * see server.ts for the process entry point.
 */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));

  app.use("/api", apiRouter);
  app.use("/api", notFound);

  // Locally hosted metadata (dev convenience)
  app.get("/metadata/:file", (req, res, next) => {
    serveMetadata(req, res, next).catch(next);
  });

  // Production: serve the built React app. In development use `npm run dev`
  // (Vite on :5173 proxies /api here).
  if (existsSync(env.frontendDist)) {
    app.use(express.static(env.frontendDist));
    app.get(/^\/(?!api|metadata).*/, (_req, res) => res.sendFile(join(env.frontendDist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
