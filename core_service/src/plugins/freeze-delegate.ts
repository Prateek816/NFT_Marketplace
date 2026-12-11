
import {
  addPlugin,
  approvePluginAuthority,
  revokePluginAuthority,
  freezeAsset as freezeAssetInstruction,
  thawAsset as thawAssetInstruction,
  fetchAsset,
} from "@metaplex-foundation/mpl-core";

import { publicKey } from "@metaplex-foundation/umi";

import { umi } from "../umi";

/**
 * 1. Add FreezeDelegate plugin to an NFT.
 *
 * initialFrozen defaults to false.
 * Set it to true if you want the NFT frozen immediately.
 *
 * The connected wallet must be authorized to add the plugin.
 */
export async function addFreezeDelegate(
  assetAddress: string,
  initialFrozen: boolean = false
) {
  const asset = publicKey(assetAddress);

  const result = await addPlugin(umi, {
    asset,
    plugin: {
      type: "FreezeDelegate",
      data: {
        frozen: initialFrozen,
      },
    },
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    frozen: initialFrozen,
    signature: result.signature,
    message: "FreezeDelegate plugin added successfully",
  };
}

/**
 * 2. Approve a wallet as FreezeDelegate.
 *
 * The current plugin authority must sign this transaction.
 */
export async function approveFreezeDelegate(
  assetAddress: string,
  delegateAddress: string
) {
  const asset = publicKey(assetAddress);
  const delegate = publicKey(delegateAddress);

  const result = await approvePluginAuthority(umi, {
    asset,
    plugin: {
      type: "FreezeDelegate",
    },
    newAuthority: {
      type: "Address",
      address: delegate,
    },
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    delegate: delegateAddress,
    signature: result.signature,
    message: "FreezeDelegate authority approved successfully",
  };
}

/**
 * 3. Freeze an NFT.
 *
 * The connected Umi identity must be the authorized delegate.
 */
export async function freezeAsset(
  assetAddress: string
) {
  const assetId = publicKey(assetAddress);

  const asset = await fetchAsset(umi, assetId);

  const result = await freezeAssetInstruction(umi, {
    asset,
    delegate: umi.identity.publicKey,
    authority: umi.identity,
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    delegate: umi.identity.publicKey,
    frozen: true,
    signature: result.signature,
    message: "NFT frozen successfully",
  };
}

/**
 * 4. Thaw (unfreeze) an NFT.
 *
 * The connected Umi identity must be the authorized delegate.
 */
export async function thawAsset(
  assetAddress: string
) {
  const assetId = publicKey(assetAddress);

  const asset = await fetchAsset(umi, assetId);

  const result = await thawAssetInstruction(umi, {
    asset,
    delegate: umi.identity,
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    delegate: umi.identity.publicKey,
    frozen: false,
    signature: result.signature,
    message: "NFT thawed successfully",
  };
}

/**
 * 5. Revoke the FreezeDelegate authority.
 *
 * The current plugin authority must authorize revocation.
 */
export async function revokeFreezeDelegate(
  assetAddress: string
) {
  const asset = publicKey(assetAddress);

  const result = await revokePluginAuthority(umi, {
    asset,
    plugin: {
      type: "FreezeDelegate",
    },
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    signature: result.signature,
    message: "FreezeDelegate authority revoked successfully",
  };
}

/**
 * 6. Fetch the current FreezeDelegate plugin and its state.
 */
export async function getFreezeStatus(
  assetAddress: string
) {
  const asset = await fetchAsset(
    umi,
    publicKey(assetAddress)
  );

  const plugin = asset.plugins.find(
    (item) => item.type === "FreezeDelegate"
  );

  if (!plugin) {
    return {
      success: true,
      asset: assetAddress,
      exists: false,
      frozen: false,
      message: "FreezeDelegate plugin not found",
    };
  }

  return {
    success: true,
    asset: assetAddress,
    exists: true,
    frozen: plugin.frozen,
    authority: plugin.authority,
    plugin,
  };
}
