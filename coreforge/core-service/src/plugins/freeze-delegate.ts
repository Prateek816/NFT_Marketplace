import { addPlugin, updatePlugin } from "@metaplex-foundation/mpl-core";
import { toCoreError } from "../common/errors";
import { prepareTransaction } from "../transactions";
import type { PreparedTransaction } from "../common/types";
import { parseBoolean, parseOptionalPublicKey } from "../common/validation";
import { approveDelegate, loadPluginContext, revokeDelegate } from "./shared";
import { parsePublicKey } from "../common/validation";

/**
 * Freeze Delegate (owner-managed). While frozen the asset cannot be
 * transferred or burned. Freeze/thaw are `updatePlugin` calls signed by the
 * current plugin authority (owner by default, or the approved delegate).
 */

/** Add the plugin. Optionally assign a delegate immediately. Signed by the OWNER. */
export async function buildAddFreezeDelegateTx(params: {
  wallet: string;
  asset: string;
  delegate?: string;
  frozen?: boolean;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const delegate = parseOptionalPublicKey(ctx.body.delegate, "delegate");
    const frozen = parseBoolean(ctx.body.frozen, "frozen", false);
    const builder = addPlugin(ctx.umi, {
      asset: ctx.asset.publicKey,
      collection: ctx.collection?.publicKey,
      plugin: {
        type: "FreezeDelegate",
        frozen,
        ...(delegate ? { authority: { type: "Address" as const, address: delegate } } : {}),
      },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Add Freeze Delegate plugin to ${ctx.asset.name}${delegate ? ` (delegate ${delegate})` : ""}`,
      authorityNote: "Signed by the asset OWNER.",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildApproveFreezeDelegateTx(params: {
  wallet: string;
  asset: string;
  delegate: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const delegate = parsePublicKey(ctx.body.delegate, "delegate");
    return await prepareTransaction(ctx.umi, approveDelegate(ctx, "FreezeDelegate", delegate), {
      description: `Set Freeze Delegate of ${ctx.asset.name} to ${delegate}`,
      authorityNote: "Signed by the CURRENT Freeze Delegate authority (the owner by default).",
      addresses: { asset: ctx.asset.publicKey, delegate },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

async function setFrozen(params: { wallet: string; asset: string }, frozen: boolean) {
  const ctx = await loadPluginContext(params);
  const builder = updatePlugin(ctx.umi, {
    asset: ctx.asset.publicKey,
    collection: ctx.collection?.publicKey,
    plugin: { type: "FreezeDelegate", frozen },
    authority: ctx.walletSigner,
  });
  return prepareTransaction(ctx.umi, builder, {
    description: `${frozen ? "Freeze" : "Thaw"} ${ctx.asset.name}`,
    authorityNote:
      "Signed by the FREEZE DELEGATE authority (the owner unless a delegate was approved). The program rejects anyone else.",
    addresses: { asset: ctx.asset.publicKey },
  });
}

export async function buildFreezeAssetTx(params: { wallet: string; asset: string }): Promise<PreparedTransaction> {
  try {
    return await setFrozen(params, true);
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildThawAssetTx(params: { wallet: string; asset: string }): Promise<PreparedTransaction> {
  try {
    return await setFrozen(params, false);
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildRevokeFreezeDelegateTx(params: {
  wallet: string;
  asset: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    return await prepareTransaction(ctx.umi, revokeDelegate(ctx, "FreezeDelegate"), {
      description: `Revoke Freeze Delegate on ${ctx.asset.name}`,
      authorityNote: "Signed by the current plugin authority (owner or the delegate itself).",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}
