import { addPlugin, updatePlugin } from "@metaplex-foundation/mpl-core";
import { toCoreError, CoreError } from "../common/errors";
import { prepareTransaction } from "../transactions";
import type { PreparedTransaction } from "../common/types";
import { parsePublicKey, requireText } from "../common/validation";
import { loadPluginContext } from "./shared";

/**
 * Autograph plugin (owner-managed).
 *
 * - Enable: the asset OWNER adds the plugin (initially with no signatures).
 * - Sign: a wallet appends ITS OWN address + message. The on-chain program
 *   only accepts an entry whose address is the signing wallet.
 * - Remove: signed by the party the program allows (owner / the signer).
 *   The program is the source of truth; errors are passed back as-is.
 */

export async function buildEnableAutographTx(params: { wallet: string; asset: string }): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const builder = addPlugin(ctx.umi, {
      asset: ctx.asset.publicKey,
      collection: ctx.collection?.publicKey,
      plugin: { type: "Autograph", signatures: [] },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Enable Autograph plugin on ${ctx.asset.name}`,
      authorityNote: "Signed by the asset OWNER.",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildSignAutographTx(params: {
  wallet: string;
  asset: string;
  message: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const message = requireText(ctx.body.message, "message", 100);
    if (!ctx.asset.autograph) {
      throw new CoreError(
        "PLUGIN_NOT_FOUND",
        "Autograph plugin is not enabled on this asset yet. The owner must enable it first."
      );
    }
    const signatures = [
      ...ctx.asset.autograph.signatures.map((s) => ({ address: s.address, message: s.message })),
      { address: ctx.wallet, message },
    ];
    const builder = updatePlugin(ctx.umi, {
      asset: ctx.asset.publicKey,
      collection: ctx.collection?.publicKey,
      plugin: { type: "Autograph", signatures },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Add autograph from ${ctx.wallet} to ${ctx.asset.name}`,
      authorityNote:
        "Signed by the wallet that is autographing — the entry's address must equal the signing wallet.",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function buildRemoveAutographTx(params: {
  wallet: string;
  asset: string;
  signer: string;
}): Promise<PreparedTransaction> {
  try {
    const ctx = await loadPluginContext(params);
    const target = parsePublicKey(ctx.body.signer, "signer");
    if (!ctx.asset.autograph) {
      throw new CoreError("PLUGIN_NOT_FOUND", "Autograph plugin is not enabled on this asset.");
    }
    const signatures = ctx.asset.autograph.signatures
      .filter((s) => s.address !== target)
      .map((s) => ({ address: s.address, message: s.message }));
    if (signatures.length === ctx.asset.autograph.signatures.length) {
      throw new CoreError("NOT_FOUND", `No autograph from ${target} on this asset.`, 404);
    }
    const builder = updatePlugin(ctx.umi, {
      asset: ctx.asset.publicKey,
      collection: ctx.collection?.publicKey,
      plugin: { type: "Autograph", signatures },
      authority: ctx.walletSigner,
    });
    return await prepareTransaction(ctx.umi, builder, {
      description: `Remove autograph of ${target} from ${ctx.asset.name}`,
      authorityNote: "Signed by the asset OWNER (the program decides who else may remove).",
      addresses: { asset: ctx.asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}
