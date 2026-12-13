import {
  addPlugin,
  approvePluginAuthority,
  revokePluginAuthority,
} from "@metaplex-foundation/mpl-core";
import type { AssetV1, CollectionV1 } from "@metaplex-foundation/mpl-core";
import type { PublicKey, Signer, Umi } from "@metaplex-foundation/umi";
import { createWalletUmi } from "../umi";
import { loadAssetWithCollection } from "../assets/assets";
import { parsePublicKey, requireObject } from "../common/validation";

/** Delegate-style plugins that share add / approve / revoke semantics. */
export type DelegatePluginType = "TransferDelegate" | "FreezeDelegate" | "BurnDelegate";

export interface PluginTxContext {
  wallet: PublicKey;
  umi: Umi;
  /** No-op signer carrying only the wallet's public key. */
  walletSigner: Signer;
  asset: AssetV1;
  collection?: CollectionV1;
  body: Record<string, unknown>;
}

/** Validate the wallet, then load the asset (+ its collection, if any). */
export async function loadPluginContext(params: unknown): Promise<PluginTxContext> {
  const body = requireObject(params);
  const wallet = parsePublicKey(body.wallet, "wallet");
  const { umi, walletSigner } = createWalletUmi(wallet);
  const { asset, collection } = await loadAssetWithCollection(umi, body.asset as string);
  return { wallet, umi, walletSigner, asset, collection, body };
}

/** Approve (or change) the plugin authority. Signed by the CURRENT plugin authority. */
export function approveDelegate(
  ctx: PluginTxContext,
  type: DelegatePluginType,
  delegate: PublicKey
) {
  return approvePluginAuthority(ctx.umi, {
    asset: ctx.asset.publicKey,
    collection: ctx.collection?.publicKey,
    plugin: { type },
    newAuthority: { type: "Address", address: delegate },
    authority: ctx.walletSigner,
  });
}

/**
 * Revoke the delegate: authority goes back to the default (Owner).
 * Signed by the current plugin authority (the delegate itself may also revoke).
 */
export function revokeDelegate(ctx: PluginTxContext, type: DelegatePluginType) {
  return revokePluginAuthority(ctx.umi, {
    asset: ctx.asset.publicKey,
    collection: ctx.collection?.publicKey,
    plugin: { type },
    authority: ctx.walletSigner,
  });
}

export { addPlugin };
