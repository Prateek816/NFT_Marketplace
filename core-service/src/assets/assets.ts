import {
  burn,
  create,
  fetchAsset,
  fetchAssetsByOwner,
  fetchCollection,
  transfer,
  update,
  type AssetV1,
  type CollectionV1,
} from "@metaplex-foundation/mpl-core";
import { generateSigner, type Umi } from "@metaplex-foundation/umi";
import { createReadUmi, createWalletUmi } from "../umi";
import { CoreError, toCoreError } from "../common/errors";
import { assetToDto, type AssetDto } from "../common/serialize";
import { prepareTransaction } from "../transactions";
import type { PreparedTransaction } from "../common/types";
import {
  optionalText,
  parseBoolean,
  parseOptionalPublicKey,
  parseOptionalUri,
  parsePublicKey,
  parseUri,
  requireObject,
  requireText,
} from "../common/validation";

// ---------------------------------------------------------------------------
// Shared helper
// ---------------------------------------------------------------------------

/**
 * Fetch an asset and, when its update authority is a collection, that collection.
 * Core needs the collection account for update / transfer / burn / plugin calls
 * on assets that belong to one.
 */
export async function loadAssetWithCollection(
  umi: Umi,
  assetAddress: string
): Promise<{ asset: AssetV1; collection?: CollectionV1 }> {
  const asset = await fetchAsset(umi, parsePublicKey(assetAddress, "asset"));
  const collection =
    asset.updateAuthority.type === "Collection" && asset.updateAuthority.address
      ? await fetchCollection(umi, asset.updateAuthority.address)
      : undefined;
  return { asset, collection };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function getAsset(assetAddress: string): Promise<AssetDto> {
  try {
    const umi = createReadUmi();
    const { asset, collection } = await loadAssetWithCollection(umi, assetAddress);
    return assetToDto(asset, collection);
  } catch (error) {
    throw toCoreError(error);
  }
}

export async function listAssetsByOwner(ownerAddress: string): Promise<AssetDto[]> {
  try {
    const owner = parsePublicKey(ownerAddress, "owner");
    const assets = await fetchAssetsByOwner(createReadUmi(), owner, {
      skipDerivePlugins: false,
    });
    return assets.map((a) => assetToDto(a));
  } catch (error) {
    throw toCoreError(error);
  }
}

// ---------------------------------------------------------------------------
// Transaction builders (wallet signs in the browser)
// ---------------------------------------------------------------------------

export interface CreateAssetParams {
  wallet: string;
  name: string;
  uri: string;
  /** Optional collection address. The wallet must be allowed to add to it. */
  collection?: string;
  /** Optional different owner. Defaults to the wallet. */
  owner?: string;
}

export async function buildCreateAssetTx(params: CreateAssetParams): Promise<PreparedTransaction> {
  const p = requireObject(params);
  const wallet = parsePublicKey(p.wallet, "wallet");
  const name = requireText(p.name, "name", 100);
  const uri = parseUri(p.uri, "uri");
  const collectionKey = parseOptionalPublicKey(p.collection, "collection");
  const owner = parseOptionalPublicKey(p.owner, "owner");

  try {
    const { umi } = createWalletUmi(wallet);
    const collection = collectionKey ? await fetchCollection(umi, collectionKey) : undefined;

    // A brand-new keypair for the asset account. It signs immediately and is
    // then discarded; it holds no funds and no authority afterwards.
    const asset = generateSigner(umi);

    const builder = create(umi, {
      asset,
      name,
      uri,
      owner,
      collection,
      // Without a collection, the wallet becomes the update authority.
      ...(collection ? {} : { updateAuthority: wallet }),
    });

    return await prepareTransaction(umi, builder, {
      description: `Create asset "${name}"${collection ? ` in collection ${collection.name}` : ""}`,
      authorityNote: collection
        ? "Connected wallet pays and must be the collection's update authority."
        : "Connected wallet pays and becomes owner and update authority.",
      addresses: { asset: asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export interface UpdateAssetParams {
  wallet: string;
  asset: string;
  name?: string;
  uri?: string;
}

export async function buildUpdateAssetTx(params: UpdateAssetParams): Promise<PreparedTransaction> {
  const p = requireObject(params);
  const wallet = parsePublicKey(p.wallet, "wallet");
  const name = optionalText(p.name, "name", 100);
  const uri = parseOptionalUri(p.uri, "uri");
  if (!name && !uri) {
    throw new CoreError("INVALID_PARAMS", 'Provide "name" and/or "uri" to update');
  }

  try {
    const { umi, walletSigner } = createWalletUmi(wallet);
    const { asset, collection } = await loadAssetWithCollection(umi, p.asset as string);

    const builder = update(umi, {
      asset,
      collection,
      name,
      uri,
      authority: walletSigner,
    });

    return await prepareTransaction(umi, builder, {
      description: `Update asset ${asset.name}`,
      authorityNote:
        "Must be signed by the asset's UPDATE AUTHORITY (the collection's update authority if the asset is in a collection) — not necessarily the owner.",
      addresses: { asset: asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export interface TransferAssetParams {
  wallet: string;
  asset: string;
  newOwner: string;
}

export async function buildTransferAssetTx(params: TransferAssetParams): Promise<PreparedTransaction> {
  const p = requireObject(params);
  const wallet = parsePublicKey(p.wallet, "wallet");
  const newOwner = parsePublicKey(p.newOwner, "newOwner");

  try {
    const { umi, walletSigner } = createWalletUmi(wallet);
    const { asset, collection } = await loadAssetWithCollection(umi, p.asset as string);

    const builder = transfer(umi, {
      asset,
      collection,
      newOwner,
      authority: walletSigner,
    });

    return await prepareTransaction(umi, builder, {
      description: `Transfer ${asset.name} to ${newOwner}`,
      authorityNote:
        "Must be signed by the asset OWNER or its Transfer Delegate. The program rejects anyone else.",
      addresses: { asset: asset.publicKey, newOwner },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}

export interface BurnAssetParams {
  wallet: string;
  asset: string;
  /** Must be exactly `true`. Burning is irreversible. */
  confirm: boolean;
}

export async function buildBurnAssetTx(params: BurnAssetParams): Promise<PreparedTransaction> {
  const p = requireObject(params);
  if (parseBoolean(p.confirm, "confirm", false) !== true) {
    throw new CoreError(
      "CONFIRMATION_REQUIRED",
      'Burning is permanent. Send "confirm": true after the user explicitly confirms.'
    );
  }
  const wallet = parsePublicKey(p.wallet, "wallet");

  try {
    const { umi, walletSigner } = createWalletUmi(wallet);
    const { asset, collection } = await loadAssetWithCollection(umi, p.asset as string);

    const builder = burn(umi, { asset, collection, authority: walletSigner });

    return await prepareTransaction(umi, builder, {
      description: `Burn ${asset.name} (permanent)`,
      authorityNote:
        "Must be signed by the asset OWNER or its Burn Delegate. Frozen assets cannot be burned.",
      addresses: { asset: asset.publicKey },
    });
  } catch (error) {
    throw toCoreError(error);
  }
}
