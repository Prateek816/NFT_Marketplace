import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { buildMetadataJson, CoreError } from "@coreforge/core-service";
import { env } from "../config";
import { route } from "../middleware";
import { readMetadata, saveMetadata } from "../services/metadataStore";

/** Mounted at /api/metadata */
export const metadataApiRouter = Router();

/**
 * Build metadata JSON from name/description/image and host it locally.
 * Development convenience only (see services/metadataStore.ts).
 */
metadataApiRouter.post(
  "/",
  route(async (req) => {
    const json = buildMetadataJson(req.body);
    const file = await saveMetadata(json);
    const base = env.publicBaseUrl || `${req.protocol}://${req.get("host")}`;
    return { uri: `${base.replace(/\/$/, "")}/metadata/${file}`, metadata: json };
  })
);

/** Mounted at GET /metadata/:file — serves locally hosted metadata JSON. */
export async function serveMetadata(req: Request, res: Response, next: NextFunction) {
  const body = await readMetadata(req.params.file);
  if (!body) return next(new CoreError("NOT_FOUND", "Metadata not found", 404));
  res.type("application/json").send(body);
}
