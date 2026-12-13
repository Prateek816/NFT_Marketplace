import {
  createCollection,
  fetchAssetsByCollection,
  fetchCollection,
  fetchCollectionsByUpdateAuthority,
  updateCollection,
} from "@metaplex-foundation/mpl-core";
import { generateSigner } from "@metaplex-foundation/umi";
import { createReadUmi, createWalletUmi } from "../umi";
import { CoreError, toCoreError } from "../common/errors";
import { assetToDto, collectionToDto, type AssetDto, type CollectionDto } from "../common/serialize";
import { prepareTransaction } from "../transactions";
import type { PreparedTransaction } from "../common/types";
import {
  optionalText,
  parseOptionalUri,
  parsePublicKey,
  parseUri,
  requireObject,
  requireText,
} from "../common/validation";

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function getCollection(address: string): Promise<CollectionDto> {
  try {
    const collection = await fetchCollection(
      createReadUmi(),
      parsePublicKey(address, "collection")
    );
    return collectionToDto(collection);
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function listCollectionsByUpdateAuthority(
  authority: string
): Promise<CollectionDto[]> {
  try {
    const collections = await fetchCollectionsByUpdateAuthority(
      createReadUmi(),
      parsePublicKey(authority, "updateAuthority")
    );
    return collections.map(collectionToDto);
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function listCollectionAssets(address: string): Promise<AssetDto[]> {
  try {
    const assets = await fetchAssetsByCollection(
      createReadUmi(),
      parsePublicKey(address, "collection"),
      { skipDerivePlugins: false }
    );
    return assets.map((a) => assetToDto(a));
  } catch (error) {
    throw toCoreError(error);
  }
}

// ---------------------------------------------------------------------------
// Transaction builders
// ---------------------------------------------------------------------------

export interface CreateCollectionParams {
  wallet: string;
  name: string;
  uri: string;
}

export async function buildCreateCollectionTx(
  params: CreateCollectionParams
): Promise<PreparedTransaction> {
  const p = requireObject(params);
  const wallet = parsePublicKey(p.wallet, "wallet");
  const name = requireText(p.name, "name", 100);
  const uri = parseUri(p.uri, "uri");

  try {
    const { umi } = createWalletUmi(wallet);
    const collection = generateSigner(umi); // ephemeral, signs once

    const builder = createCollection(umi, {
      collection,
      name,
      uri,
      updateAuthority: wallet,
    });

    return await prepareTransaction(umi, builder, {
      description: `Create collection "${name}"`,
      authorityNote: "Connected wallet pays and becomes the collection's update authority.",
      addresses: { collection: collection.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export interface UpdateCollectionParams {
  wallet: string;
  collection: string;
  name?: string;
  uri?: string;
}

export async function buildUpdateCollectionTx(
  params: UpdateCollectionParams
): Promise<PreparedTransaction> {
  const p = requireObject(params);
  const wallet = parsePublicKey(p.wallet, "wallet");
  const collection = parsePublicKey(p.collection, "collection");
  const name = optionalText(p.name, "name", 100);
  const uri = parseOptionalUri(p.uri, "uri");
  if (!name && !uri) {
    throw new CoreError("INVALID_PARAMS", 'Provide "name" and/or "uri" to update');
  }

  try {
    const { umi, walletSigner } = createWalletUmi(wallet);
    const builder = updateCollection(umi, {
      collection,
      name,
      uri,
      authority: walletSigner,
    });

    return await prepareTransaction(umi, builder, {
      description: "Update collection metadata",
      authorityNote: "Must be signed by the collection's UPDATE AUTHORITY.",
      addresses: { collection },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}
