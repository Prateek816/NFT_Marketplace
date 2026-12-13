import { Router } from "express";
import {
  buildBurnAssetTx,
  buildCreateAssetTx,
  buildTransferAssetTx,
  buildUpdateAssetTx,
  getAsset,
  listAssetsByOwner,
} from "@coreforge/core-service";
import { route } from "../middleware";

export const assetsRouter = Router();

// Reads
assetsRouter.get("/", route((req) => listAssetsByOwner(String(req.query.owner ?? ""))));
assetsRouter.get("/:address", route((req) => getAsset(req.params.address)));

// Each POST only BUILDS an unsigned transaction for the wallet to sign.
assetsRouter.post("/create", route((req) => buildCreateAssetTx(req.body)));
assetsRouter.post("/update", route((req) => buildUpdateAssetTx(req.body)));
assetsRouter.post("/transfer", route((req) => buildTransferAssetTx(req.body)));
assetsRouter.post("/burn", route((req) => buildBurnAssetTx(req.body)));
