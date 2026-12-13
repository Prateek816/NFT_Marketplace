import { Router } from "express";
import { CLUSTER, getRpcUrl } from "../../core/config";
import { createReadUmi } from "../../core/context";
import { CoreError } from "../../core/errors";
import { buildMetadataJson } from "../../core/metadata";
import { sendSignedTransaction } from "../../core/transactions";
import { getWalletBalance } from "../../core/wallet";
import { route } from "../http";
import { readMetadata, saveMetadata } from "../metadataStore";

export const miscRouter = Router();

/** Health check. `rpcReachable` tells the UI whether Devnet answers. */
miscRouter.get(
  "/health",
  route(async () => {
    let rpcReachable = false;
    try {
      await Promise.race([
        createReadUmi().rpc.getSlot(),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000)),
      ]);
      rpcReachable = true;
    } catch {
      rpcReachable = false;
    }
    return { status: "ok", cluster: CLUSTER, rpcUrl: getRpcUrl(), rpcReachable, time: new Date().toISOString() };
  })
);

miscRouter.get("/wallet/:address/balance", route((req) => getWalletBalance(req.params.address)));

/** Relay a transaction that Phantom has already signed. */
miscRouter.post("/tx/send", route((req) => sendSignedTransaction(req.body ?? {})));

/**
 * Build metadata JSON from name/description/image and host it locally.
 * Development convenience only (see metadataStore.ts).
 */
miscRouter.post(
  "/metadata",
  route(async (req) => {
    const json = buildMetadataJson(req.body);
    const file = await saveMetadata(json);
    const base = process.env.PUBLIC_BASE_URL?.trim() || `${req.protocol}://${req.get("host")}`;
    return { uri: `${base.replace(/\/$/, "")}/metadata/${file}`, metadata: json };
  })
);

/** Serve locally hosted metadata JSON. */
export async function serveMetadata(
  req: import("express").Request,
  res: import("express").Response,
  next: import("express").NextFunction
) {
  const body = await readMetadata(req.params.file);
  if (!body) return next(new CoreError("NOT_FOUND", "Metadata not found", 404));
  res.type("application/json").send(body);
}
