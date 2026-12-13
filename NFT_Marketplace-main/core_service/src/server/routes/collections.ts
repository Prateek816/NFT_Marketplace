import { Router } from "express";
import {
  buildCreateCollectionTx,
  buildUpdateCollectionTx,
  getCollection,
  listCollectionAssets,
  listCollectionsByUpdateAuthority,
} from "../../core/collections";
import { route } from "../http";

export const collectionsRouter = Router();

// Reads
collectionsRouter.get(
  "/",
  route((req) => listCollectionsByUpdateAuthority(String(req.query.updateAuthority ?? "")))
);
collectionsRouter.get("/:address", route((req) => getCollection(req.params.address)));
collectionsRouter.get("/:address/assets", route((req) => listCollectionAssets(req.params.address)));

// Transaction builders
collectionsRouter.post("/create", route((req) => buildCreateCollectionTx(req.body)));
collectionsRouter.post("/update", route((req) => buildUpdateCollectionTx(req.body)));
