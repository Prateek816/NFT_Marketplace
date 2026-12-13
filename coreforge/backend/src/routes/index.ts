import { Router } from "express";
import { assetsRouter } from "./assets";
import { collectionsRouter } from "./collections";
import { metadataApiRouter } from "./metadata";
import { pluginsRouter } from "./plugins";
import { systemRouter } from "./system";

/** All JSON routes, mounted by app.ts under /api. */
export const apiRouter = Router();
apiRouter.use("/assets", assetsRouter);
apiRouter.use("/collections", collectionsRouter);
apiRouter.use("/plugins", pluginsRouter);
apiRouter.use("/metadata", metadataApiRouter);
apiRouter.use("/", systemRouter);
