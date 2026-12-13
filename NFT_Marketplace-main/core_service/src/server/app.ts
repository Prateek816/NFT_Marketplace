import express from "express";
import { dirname, join } from "node:path";
import { assetsRouter } from "./routes/assets";
import { collectionsRouter } from "./routes/collections";
import { miscRouter, serveMetadata } from "./routes/misc";
import { pluginsRouter } from "./routes/plugins";
import { cors, errorHandler, notFound } from "./http";

/**
 * Build the Express app. Importing this module does not start a server;
 * see ../server.ts for the entry point that listens on a port.
 */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));

  // JSON API
  app.use("/api/assets", assetsRouter);
  app.use("/api/collections", collectionsRouter);
  app.use("/api/plugins", pluginsRouter);
  app.use("/api", miscRouter);
  app.use("/api", notFound);

  // Locally hosted metadata (dev convenience)
  app.get("/metadata/:file", (req, res, next) => {
    serveMetadata(req, res, next).catch(next);
  });

  // Phantom needs web3.js VersionedTransaction objects to sign. Serve the
  // browser build that ships with the Umi dependency tree (no CDN, no build step).
  app.get("/vendor/web3.js", (_req, res) => {
    res.sendFile(join(dirname(require.resolve("@solana/web3.js")), "index.iife.min.js"));
  });

  // Frontend (plain HTML/CSS/JS)
  app.use(express.static(join(__dirname, "..", "public")));

  app.use(errorHandler);
  return app;
}
