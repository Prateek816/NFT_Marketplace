import { Router } from "express";
import {
  buildAddBurnDelegateTx,
  buildAddFreezeDelegateTx,
  buildAddFreezeExecuteTx,
  buildAddTransferDelegateTx,
  buildApproveBurnDelegateTx,
  buildApproveFreezeDelegateTx,
  buildApproveTransferDelegateTx,
  buildCreateWithPermanentFreezeExecuteTx,
  buildDelegateBurnTx,
  buildDelegateTransferTx,
  buildEnableAutographTx,
  buildExecuteTransferSolTx,
  buildFreezeAssetTx,
  buildRemoveAutographTx,
  buildRevokeBurnDelegateTx,
  buildRevokeFreezeDelegateTx,
  buildRevokeTransferDelegateTx,
  buildSetFreezeExecuteTx,
  buildSignAutographTx,
  buildThawAssetTx,
  getAsset,
  getAssetSignerAddress,
} from "@coreforge/core-service";
import { route } from "../middleware";

export const pluginsRouter = Router();

// Plugin state of an asset (authority + data of every plugin) and its PDA wallet.
pluginsRouter.get(
  "/:asset",
  route(async (req) => ({
    asset: await getAsset(req.params.asset),
    assetSigner: getAssetSignerAddress(req.params.asset),
  }))
);

// Autograph
pluginsRouter.post("/autograph/enable", route((req) => buildEnableAutographTx(req.body)));
pluginsRouter.post("/autograph/sign", route((req) => buildSignAutographTx(req.body)));
pluginsRouter.post("/autograph/remove", route((req) => buildRemoveAutographTx(req.body)));

// Transfer Delegate
pluginsRouter.post("/transfer-delegate/add", route((req) => buildAddTransferDelegateTx(req.body)));
pluginsRouter.post("/transfer-delegate/approve", route((req) => buildApproveTransferDelegateTx(req.body)));
pluginsRouter.post("/transfer-delegate/revoke", route((req) => buildRevokeTransferDelegateTx(req.body)));
pluginsRouter.post("/transfer-delegate/transfer", route((req) => buildDelegateTransferTx(req.body)));

// Freeze Delegate
pluginsRouter.post("/freeze-delegate/add", route((req) => buildAddFreezeDelegateTx(req.body)));
pluginsRouter.post("/freeze-delegate/approve", route((req) => buildApproveFreezeDelegateTx(req.body)));
pluginsRouter.post("/freeze-delegate/freeze", route((req) => buildFreezeAssetTx(req.body)));
pluginsRouter.post("/freeze-delegate/thaw", route((req) => buildThawAssetTx(req.body)));
pluginsRouter.post("/freeze-delegate/revoke", route((req) => buildRevokeFreezeDelegateTx(req.body)));

// Freeze Execute
pluginsRouter.post("/freeze-execute/create-permanent", route((req) => buildCreateWithPermanentFreezeExecuteTx(req.body)));
pluginsRouter.post("/freeze-execute/add", route((req) => buildAddFreezeExecuteTx(req.body)));
pluginsRouter.post("/freeze-execute/set", route((req) => buildSetFreezeExecuteTx(req.body)));
pluginsRouter.post("/freeze-execute/execute", route((req) => buildExecuteTransferSolTx(req.body)));

// Burn Delegate
pluginsRouter.post("/burn-delegate/add", route((req) => buildAddBurnDelegateTx(req.body)));
pluginsRouter.post("/burn-delegate/approve", route((req) => buildApproveBurnDelegateTx(req.body)));
pluginsRouter.post("/burn-delegate/revoke", route((req) => buildRevokeBurnDelegateTx(req.body)));
pluginsRouter.post("/burn-delegate/burn", route((req) => buildDelegateBurnTx(req.body)));
