import { Router } from "express";
import {
  CLUSTER,
  createReadUmi,
  getRpcUrl,
  getWalletBalance,
  sendSignedTransaction,
} from "@coreforge/core-service";
import { route } from "../middleware";

export const systemRouter = Router();

/** Health check. `rpcReachable` tells the UI whether Devnet answers. */
systemRouter.get(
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

systemRouter.get("/wallet/:address/balance", route((req) => getWalletBalance(req.params.address)));

/** Relay a transaction that the wallet has already signed. */
systemRouter.post("/tx/send", route((req) => sendSignedTransaction(req.body ?? {})));
