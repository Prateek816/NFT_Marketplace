import { addPlugin, transfer } from "@metaplex-foundation/mpl-core";
import { toCoreError } from "../common/errors";
import { prepareTransaction } from "../transactions";
import type { PreparedTransaction } from "../common/types";
import { parsePublicKey } from "../common/validation";
import { approveDelegate, loadPluginContext, revokeDelegate } from "./shared";

/**
 * Transfer Delegate (owner-managed): lets a delegate transfer the asset.
 * The delegate authority is automatically reset when the asset changes owner.
 */

/** Add the plugin and assign the delegate in one step. Signed by the OWNER. */
export async function buildAddTransferDelegateTx(params: {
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
        type: "TransferDelegate",
        authority: { type: "Address", address: delegate },
      },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Add Transfer Delegate ${delegate} to ${ctx.asset.name}`,
      authorityNote: "Signed by the asset OWNER.",
      addresses: { asset: ctx.asset.publicKey, delegate },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

/** Change the delegate of an existing plugin. Signed by the CURRENT plugin authority. */
export async function buildApproveTransferDelegateTx(params: {
  wallet: string;
  asset: string;
  delegate: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const delegate = parsePublicKey(ctx.body.delegate, "delegate");
    return await prepareTransaction(
      ctx.umi,
      approveDelegate(ctx, "TransferDelegate", delegate),
      {
        description: `Set Transfer Delegate of ${ctx.asset.name} to ${delegate}`,
        authorityNote: "Signed by the CURRENT Transfer Delegate authority (the owner by default).",
        addresses: { asset: ctx.asset.publicKey, delegate },
      }
    );
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildRevokeTransferDelegateTx(params: {
  wallet: string;
  asset: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    return await prepareTransaction(ctx.umi, revokeDelegate(ctx, "TransferDelegate"), {
      description: `Revoke Transfer Delegate on ${ctx.asset.name}`,
      authorityNote: "Signed by the current plugin authority (owner or the delegate itself).",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

/** Transfer performed by the connected wallet acting as the delegate. */
export async function buildDelegateTransferTx(params: {
  wallet: string;
  asset: string;
  newOwner: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const newOwner = parsePublicKey(ctx.body.newOwner, "newOwner");
    const builder = transfer(ctx.umi, {
      asset: ctx.asset,
      collection: ctx.collection,
      newOwner,
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Delegate transfer of ${ctx.asset.name} to ${newOwner}`,
      authorityNote:
        "Signed by the TRANSFER DELEGATE wallet. The program rejects it if this wallet is not the delegate (or owner).",
      addresses: { asset: ctx.asset.publicKey, newOwner },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}
