
import {
  addPlugin,
  updatePlugin,
  fetchAsset,
  addCollectionPlugin,
} from '@metaplex-foundation/mpl-core';

import { publicKey } from '@metaplex-foundation/umi';
import { umi } from '../umi';

// 1. Enable Autograph plugin on an Asset.
// Call this once when the owner enables autographs.
export async function enableAssetAutograph(
  assetAddress: string
) {
  const assetId = publicKey(assetAddress);

  return await addPlugin(umi, {
    asset: assetId,
    plugin: {
      type: 'Autograph',
      signatures: [],
    },
  }).sendAndConfirm(umi);
}

// 2. Add an autograph to an existing Asset.
export async function signAsset(
  assetAddress: string,
  message: string
) {
  const assetId = publicKey(assetAddress);

  const asset = await fetchAsset(umi, assetId, {
    skipDerivePlugins: false,
  });

  if (!asset.autograph) {
    throw new Error('Autograph plugin is not enabled');
  }

  const newAutograph = {
    address: umi.identity.publicKey,
    message,
  };

  const signatures = [
    ...asset.autograph.signatures,
    newAutograph,
  ];

  return await updatePlugin(umi, {
    asset: assetId,
    plugin: {
      type: 'Autograph',
      signatures,
    },
    authority: umi.identity,
  }).sendAndConfirm(umi);
}

// 3. Remove an autograph.
// Only the asset owner or authorized delegate can do this.
export async function removeAutograph(
  assetAddress: string,
  signerAddress: string
) {
  const assetId = publicKey(assetAddress);
  const signer = publicKey(signerAddress);

  const asset = await fetchAsset(umi, assetId, {
    skipDerivePlugins: false,
  });

  if (!asset.autograph) {
    throw new Error('Autograph plugin is not enabled');
  }

  const signatures = asset.autograph.signatures.filter(
    (item) => item.address !== signer
  );

  return await updatePlugin(umi, {
    asset: assetId,
    plugin: {
      type: 'Autograph',
      signatures,
    },
    authority: umi.identity,
  }).sendAndConfirm(umi);
}

// 4. Enable Autograph on a Collection.
export async function enableCollectionAutograph(
  collectionAddress: string
) {
  const collectionId = publicKey(collectionAddress);

  return await addCollectionPlugin(umi, {
    collection: collectionId,
    plugin: {
      type: 'Autograph',
      signatures: [],
    },
  }).sendAndConfirm(umi);
}
