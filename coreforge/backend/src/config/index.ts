import dotenv from "dotenv";
import { resolve } from "node:path";

// Load coreforge/.env (monorepo root), then backend/.env if present.
// Paths work from both src/ (tsx) and dist/ (compiled): both sit one level under backend/.
dotenv.config({ path: resolve(__dirname, "..", "..", "..", ".env"), quiet: true });
dotenv.config({ path: resolve(__dirname, "..", "..", ".env"), quiet: true });

export const env = {
  port: Number(process.env.PORT ?? 3001),
  corsOrigin: process.env.CORS_ORIGIN?.trim() || "*",
  publicBaseUrl: process.env.PUBLIC_BASE_URL?.trim() || undefined,
  /** Built React app, served in production if it exists. */
  frontendDist: resolve(__dirname, "..", "..", "..", "frontend", "dist"),
  /** Dev-only local metadata JSON store. */
  metadataDir: resolve(__dirname, "..", "..", "data", "metadata"),
};
