import { Router } from "express";
import {
  buildCreateCollectionTx,
  buildUpdateCollectionTx,
  getCollection,
  listCollectionAssets,
  listCollectionsByUpdateAuthority,
} from "@coreforge/core-service";
import { route } from "../middleware";

export const collectionsRouter = Router();

collectionsRouter.get("/", route((req) => listCollectionsByUpdateAuthority(String(req.query.updateAuthority ?? ""))));
collectionsRouter.get("/:address", route((req) => getCollection(req.params.address)));
collectionsRouter.get("/:address/assets", route((req) => listCollectionAssets(req.params.address)));

collectionsRouter.post("/create", route((req) => buildCreateCollectionTx(req.body)));
collectionsRouter.post("/update", route((req) => buildUpdateCollectionTx(req.body)));
