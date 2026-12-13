import { addPlugin, burn } from "@metaplex-foundation/mpl-core";
import { CoreError, toCoreError } from "../common/errors";
import { prepareTransaction } from "../transactions";
import type { PreparedTransaction } from "../common/types";
import { parseBoolean, parsePublicKey } from "../common/validation";
import { approveDelegate, loadPluginContext, revokeDelegate } from "./shared";

/** Burn Delegate (owner-managed): lets a delegate permanently burn the asset. */

export async function buildAddBurnDelegateTx(params: {
  wallet: string;
  asset: string;
  delegate: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const delegate = parsePublicKey(ctx.body.delegate, "delegate");
    const builder = addPlugin(ctx.umi, {
      asset: ctx.asset.publicKey,
      collection: ctx.collection?.publicKey,
      plugin: {
        type: "BurnDelegate",
        authority: { type: "Address", address: delegate },
      },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Add Burn Delegate ${delegate} to ${ctx.asset.name}`,
      authorityNote: "Signed by the asset OWNER.",
      addresses: { asset: ctx.asset.publicKey, delegate },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildApproveBurnDelegateTx(params: {
  wallet: string;
  asset: string;
  delegate: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const delegate = parsePublicKey(ctx.body.delegate, "delegate");
    return await prepareTransaction(ctx.umi, approveDelegate(ctx, "BurnDelegate", delegate), {
      description: `Set Burn Delegate of ${ctx.asset.name} to ${delegate}`,
      authorityNote: "Signed by the CURRENT Burn Delegate authority (the owner by default).",
      addresses: { asset: ctx.asset.publicKey, delegate },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildRevokeBurnDelegateTx(params: {
  wallet: string;
  asset: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    return await prepareTransaction(ctx.umi, revokeDelegate(ctx, "BurnDelegate"), {
      description: `Revoke Burn Delegate on ${ctx.asset.name}`,
      authorityNote: "Signed by the current plugin authority (owner or the delegate itself).",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

/** Burn performed by the connected wallet acting as the Burn Delegate. Irreversible. */
export async function buildDelegateBurnTx(params: {
  wallet: string;
  asset: string;
  confirm: boolean;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    if (parseBoolean(ctx.body.confirm, "confirm", false) !== true) {
      throw new CoreError(
        "CONFIRMATION_REQUIRED",
        'Burning is permanent. Send "confirm": true after the user explicitly confirms.'
      );
    }
    const builder = burn(ctx.umi, {
      asset: ctx.asset,
      collection: ctx.collection,
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Delegate burn of ${ctx.asset.name} (permanent)`,
      authorityNote:
        "Signed by the BURN DELEGATE wallet. The program rejects it if this wallet is not the delegate (or owner).",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}
