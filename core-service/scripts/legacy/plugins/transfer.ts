import {
  addPlugin,
  approvePluginAuthority,
  revokePluginAuthority,
  fetchAsset,
  fetchCollection,
  transfer,
} from "@metaplex-foundation/mpl-core";

import { publicKey } from "@metaplex-foundation/umi";

import { umi } from "../umi";

/**
 * Add a TransferDelegate plugin to an NFT.
 * The delegate will receive authority to transfer the NFT.
 */
export async function addTransferDelegate(
  assetAddress: string,
  delegateAddress: string
) {
  const asset = publicKey(assetAddress);
  const delegate = publicKey(delegateAddress);

  const result = await addPlugin(umi, {
    asset,
    plugin: {
      type: "TransferDelegate",
      authority: {
        type: "Address",
        address: delegate,
      },
    },
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    delegate: delegateAddress,
    signature: result.signature,
    message: "TransferDelegate plugin added successfully",
  };
}

/**
 * Approve or change the TransferDelegate authority.
 *
 * The current plugin authority must authorize this operation.
 */
export async function approveTransferDelegate(
  assetAddress: string,
  newDelegateAddress: string
) {
  const asset = publicKey(assetAddress);
  const newDelegate = publicKey(newDelegateAddress);

  const result = await approvePluginAuthority(umi, {
    asset,
    plugin: {
      type: "TransferDelegate",
    },
    newAuthority: {
      type: "Address",
      address: newDelegate,
    },
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    newDelegate: newDelegateAddress,
    signature: result.signature,
    message: "Transfer delegate authority updated successfully",
  };
}

/**
 * Revoke the TransferDelegate authority.
 *
 * This revokes the delegated authority, not the NFT itself.
 */
export async function revokeTransferDelegate(
  assetAddress: string
) {
  const asset = publicKey(assetAddress);

  const result = await revokePluginAuthority(umi, {
    asset,
    plugin: {
      type: "TransferDelegate",
    },
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    signature: result.signature,
    message: "Transfer delegate authority revoked successfully",
  };
}

/**
 * Fetch an NFT and inspect its TransferDelegate plugin.
 */
export async function getTransferDelegate(
  assetAddress: string
) {
  const asset = await fetchAsset(
    umi,
    publicKey(assetAddress)
  );

  const plugin = asset.plugins.find(
    (item) => item.type === "TransferDelegate"
  );

  return {
    success: true,
    asset: assetAddress,
    exists: !!plugin,
    plugin: plugin ?? null,
    owner: asset.owner,
    updateAuthority: asset.updateAuthority,
  };
}

/**
 * Transfer an NFT.
 *
 * The connected Umi identity must have the required transfer
 * authority (owner or valid transfer delegate).
 */
export async function transferAssetWithDelegate(
  assetAddress: string,
  newOwnerAddress: string
) {
  const assetId = publicKey(assetAddress);
  const newOwner = publicKey(newOwnerAddress);

  // Fetch current asset state.
  const asset = await fetchAsset(umi, assetId);

  // Fetch collection if this asset belongs to one.
  const collection =
    asset.updateAuthority.type === "Collection"
      ? await fetchCollection(
          umi,
          asset.updateAuthority.address
        )
      : undefined;

  const result = await transfer(umi, {
    asset,
    newOwner,
    collection,
  }).sendAndConfirm(umi);

  return {
    success: true,
    asset: assetAddress,
    newOwner: newOwnerAddress,
    signature: result.signature,
    message: "NFT transferred successfully",
  };
}
