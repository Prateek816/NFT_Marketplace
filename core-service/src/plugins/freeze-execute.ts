import {
  addPlugin,
  create,
  execute,
  fetchCollection,
  findAssetSignerPda,
  updatePlugin,
} from "@metaplex-foundation/mpl-core";
import { generateSigner, publicKey, type Instruction } from "@metaplex-foundation/umi";
import { createReadUmi, createWalletUmi } from "../umi";
import { CoreError, toCoreError } from "../common/errors";
import { prepareTransaction } from "../transactions";
import type { PreparedTransaction } from "../common/types";
import {
  parseBoolean,
  parseLamports,
  parseOptionalPublicKey,
  parsePublicKey,
  parseUri,
  requireObject,
  requireText,
} from "../common/validation";
import { loadPluginContext } from "./shared";

/**
 * Freeze Execute — what it really is
 * ----------------------------------
 * Every Core asset has an "asset signer" PDA that can hold SOL/tokens and sign
 * CPIs through Core's `Execute` instruction. Freeze Execute does NOT freeze
 * transfers or burns (that is Freeze Delegate). It only blocks `Execute`, i.e.
 * it freezes what the asset's own PDA wallet can do.
 *
 * Two flavours exist in mpl-core 1.10:
 *  - `FreezeExecute`          owner-managed, can be added to an existing asset.
 *  - `PermanentFreezeExecute` permanent, can ONLY be added when the asset is
 *                             created; its authority defaults to the update
 *                             authority and it cannot be removed.
 */

export type FreezeExecuteKind = "FreezeExecute" | "PermanentFreezeExecute";

/** The PDA "wallet" owned by an asset (address only). */
export function getAssetSignerAddress(assetAddress: string): string {
  const asset = parsePublicKey(assetAddress, "asset");
  const [pda] = findAssetSignerPda(createReadUmi(), { asset });
  return pda;
}

/** Create a NEW asset that carries a PermanentFreezeExecute plugin (create-time only). */
export async function buildCreateWithPermanentFreezeExecuteTx(params: {
  wallet: string;
  name: string;
  uri: string;
  frozen?: boolean;
  collection?: string;
}): Promise<PreparedTransaction> {
  try {
    const body = requireObject(params);
    const wallet = parsePublicKey(body.wallet, "wallet");
    const name = requireText(body.name, "name", 100);
    const uri = parseUri(body.uri, "uri");
    const frozen = parseBoolean(body.frozen, "frozen", false);
    const collectionKey = parseOptionalPublicKey(body.collection, "collection");

    const { umi } = createWalletUmi(wallet);
    const collection = collectionKey ? await fetchCollection(umi, collectionKey) : undefined;
    const asset = generateSigner(umi);

    const builder = create(umi, {
      asset,
      name,
      uri,
      collection,
      ...(collection ? {} : { updateAuthority: wallet }),
      plugins: [
        {
          type: "PermanentFreezeExecute",
          frozen,
          // Authority that may later freeze/thaw Execute: the update authority.
          authority: { type: "UpdateAuthority" },
        },
      ],
    });

    return await prepareTransaction(umi, builder, {
      description: `Create "${name}" with PermanentFreezeExecute (frozen=${frozen})`,
      authorityNote:
        "Connected wallet pays and becomes owner + update authority. Permanent plugins can only be added at creation.",
      addresses: { asset: asset.publicKey, assetSigner: findAssetSignerPda(umi, { asset: asset.publicKey })[0] },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

/** Add the owner-managed FreezeExecute plugin to an existing asset. Signed by the OWNER. */
export async function buildAddFreezeExecuteTx(params: {
  wallet: string;
  asset: string;
  frozen?: boolean;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const frozen = parseBoolean(ctx.body.frozen, "frozen", false);
    const builder = addPlugin(ctx.umi, {
      asset: ctx.asset.publicKey,
      collection: ctx.collection?.publicKey,
      plugin: { type: "FreezeExecute", frozen },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Add FreezeExecute (frozen=${frozen}) to ${ctx.asset.name}`,
      authorityNote: "Signed by the asset OWNER.",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

/** Freeze / thaw Execute. Signed by the plugin's authority. */
export async function buildSetFreezeExecuteTx(params: {
  wallet: string;
  asset: string;
  frozen: boolean;
  kind?: FreezeExecuteKind;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const frozen = parseBoolean(ctx.body.frozen, "frozen");
    const kind = (ctx.body.kind ?? "FreezeExecute") as FreezeExecuteKind;
    if (kind !== "FreezeExecute" && kind !== "PermanentFreezeExecute") {
      throw new CoreError("INVALID_PARAMS", '"kind" must be "FreezeExecute" or "PermanentFreezeExecute"');
    }
    const builder = updatePlugin(ctx.umi, {
      asset: ctx.asset.publicKey,
      collection: ctx.collection?.publicKey,
      plugin: { type: kind, frozen },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `${frozen ? "Freeze" : "Thaw"} Execute on ${ctx.asset.name} (${kind})`,
      authorityNote:
        kind === "PermanentFreezeExecute"
          ? "Signed by the PermanentFreezeExecute authority (the UPDATE AUTHORITY by default)."
          : "Signed by the FreezeExecute authority (the OWNER by default).",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

/**
 * Demo: move SOL out of the asset's PDA wallet via Core's Execute instruction.
 * Fund the PDA first (any wallet can send SOL to the PDA address). If Execute
 * is frozen, the program rejects this — that is the point of the plugin.
 */
export async function buildExecuteTransferSolTx(params: {
  wallet: string;
  asset: string;
  recipient: string;
  lamports: number | string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const recipient = parsePublicKey(ctx.body.recipient, "recipient");
    const lamports = parseLamports(ctx.body.lamports, "lamports");
    const [assetSigner] = findAssetSignerPda(ctx.umi, { asset: ctx.asset.publicKey });

    // System Program "Transfer" instruction: u32 index (2) + u64 lamports (LE).
    const data = new Uint8Array(12);
    const view = new DataView(data.buffer);
    view.setUint32(0, 2, true);
    view.setBigUint64(4, lamports, true);
    const transferIx: Instruction = {
      programId: publicKey("11111111111111111111111111111111"),
      keys: [
        { pubkey: assetSigner, isSigner: true, isWritable: true }, // signs via CPI
        { pubkey: recipient, isSigner: false, isWritable: true },
      ],
      data,
    };

    const builder = execute(ctx.umi, {
      asset: ctx.asset,
      collection: ctx.collection,
      instructions: [transferIx],
      authority: ctx.walletSigner,
    });

    return await prepareTransaction(ctx.umi, builder, {
      description: `Execute: send ${lamports} lamports from ${ctx.asset.name}'s PDA (${assetSigner}) to ${recipient}`,
      authorityNote:
        "Signed by the asset OWNER (or an execution delegate). Fails on-chain while Execute is frozen.",
      addresses: { asset: ctx.asset.publicKey, assetSigner, recipient },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}
