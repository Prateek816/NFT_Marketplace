import { isFrozen, type AssetV1, type CollectionV1 } from "@metaplex-foundation/mpl-core";
import { explorerAddressUrl } from "./config";

/** Make any SDK value JSON-safe (bigint -> string, Option -> value|null, bytes -> number[]). */
export function toJson(value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Uint8Array) return Array.from(value);
  if (Array.isArray(value)) return value.map(toJson);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (obj.__option === "Some") return toJson(obj.value);
    if (obj.__option === "None") return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "function") continue;
      out[k] = toJson(v);
    }
    return out;
  }
  return value;
}

/** Plugin key on the SDK object -> on-chain plugin name. */
const PLUGIN_KEYS: Record<string, string> = {
  addBlocker: "AddBlocker",
  attributes: "Attributes",
  autograph: "Autograph",
  bubblegumV2: "BubblegumV2",
  burnDelegate: "BurnDelegate",
  edition: "Edition",
  freezeDelegate: "FreezeDelegate",
  freezeExecute: "FreezeExecute",
  groups: "Groups",
  immutableMetadata: "ImmutableMetadata",
  masterEdition: "MasterEdition",
  permanentBurnDelegate: "PermanentBurnDelegate",
  permanentFreezeDelegate: "PermanentFreezeDelegate",
  permanentFreezeExecute: "PermanentFreezeExecute",
  permanentTransferDelegate: "PermanentTransferDelegate",
  royalties: "Royalties",
  transferDelegate: "TransferDelegate",
  updateDelegate: "UpdateDelegate",
  verifiedCreators: "VerifiedCreators",
};

export interface AuthorityDto {
  /** Owner | UpdateAuthority | Address | None */
  type: string;
  /** Explicit address when type is Address */
  address: string | null;
  /** Best-effort wallet that currently holds this authority */
  resolved: string | null;
}

export interface PluginDto {
  name: string;
  key: string;
  authority: AuthorityDto;
  data: unknown;
}

export interface CollectionRefDto {
  address: string;
  name?: string;
  updateAuthority?: string;
}

export interface AssetDto {
  address: string;
  explorerUrl: string;
  name: string;
  uri: string;
  /** NFT owner. NOT necessarily the update authority. */
  owner: string;
  /** Who may change name/uri. NOT necessarily the owner. */
  updateAuthority: { type: string; address: string | null };
  collection: CollectionRefDto | null;
  frozen: boolean;
  plugins: PluginDto[];
}

export interface CollectionDto {
  address: string;
  explorerUrl: string;
  name: string;
  uri: string;
  updateAuthority: string;
  numMinted: number;
  currentSize: number;
  plugins: PluginDto[];
}

function authorityDto(
  authority: { type: string; address?: string } | undefined,
  ctx: { owner?: string; updateAuthority?: string | null }
): AuthorityDto {
  const type = authority?.type ?? "None";
  const address = authority?.address ?? null;
  let resolved: string | null = null;
  if (type === "Address") resolved = address;
  else if (type === "Owner") resolved = ctx.owner ?? null;
  else if (type === "UpdateAuthority") resolved = ctx.updateAuthority ?? null;
  return { type, address, resolved };
}

function pluginsOf(
  source: Record<string, any>,
  ctx: { owner?: string; updateAuthority?: string | null }
): PluginDto[] {
  const plugins: PluginDto[] = [];
  for (const [key, name] of Object.entries(PLUGIN_KEYS)) {
    const plugin = source[key];
    if (!plugin || typeof plugin !== "object") continue;
    const { authority, offset: _offset, ...rest } = plugin;
    plugins.push({
      name,
      key,
      authority: authorityDto(authority, ctx),
      data: toJson(rest),
    });
  }
  return plugins;
}

export function assetToDto(
  asset: AssetV1,
  collection?: CollectionV1 | null
): AssetDto {
  const ua = asset.updateAuthority;
  const collectionAddress = ua.type === "Collection" ? (ua.address as string) : null;
  const collectionUpdateAuthority = collection?.updateAuthority as string | undefined;
  const effectiveUpdateAuthority =
    ua.type === "Address" ? (ua.address as string) : collectionUpdateAuthority ?? null;

  return {
    address: asset.publicKey,
    explorerUrl: explorerAddressUrl(asset.publicKey),
    name: asset.name,
    uri: asset.uri,
    owner: asset.owner,
    updateAuthority: { type: ua.type, address: (ua.address as string) ?? null },
    collection: collectionAddress
      ? {
          address: collectionAddress,
          name: collection?.name,
          updateAuthority: collectionUpdateAuthority,
        }
      : null,
    frozen: isFrozen(asset, collection ?? undefined),
    plugins: pluginsOf(asset as unknown as Record<string, any>, {
      owner: asset.owner,
      updateAuthority: effectiveUpdateAuthority,
    }),
  };
}

export function collectionToDto(collection: CollectionV1): CollectionDto {
  return {
    address: collection.publicKey,
    explorerUrl: explorerAddressUrl(collection.publicKey),
    name: collection.name,
    uri: collection.uri,
    updateAuthority: collection.updateAuthority,
    numMinted: Number(collection.numMinted),
    currentSize: Number(collection.currentSize),
    plugins: pluginsOf(collection as unknown as Record<string, any>, {
      updateAuthority: collection.updateAuthority,
    }),
  };
}

