import { api } from "./api";

export function resolveUri(uri?: string | null): string | null {
  if (!uri) return null;
  if (uri.startsWith("ipfs://")) return "https://ipfs.io/ipfs/" + uri.slice(7);
  if (uri.startsWith("ar://")) return "https://arweave.net/" + uri.slice(5);
  return /^https?:\/\//i.test(uri) ? uri : null;
}

const cache = new Map<string, Promise<{ image?: string } | null>>();
export function loadMetadata(uri: string) {
  const url = resolveUri(uri);
  if (!url) return Promise.resolve(null);
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return cache.get(url)!;
}

export async function loadImageUrl(uri: string): Promise<string | null> {
  return resolveUri((await loadMetadata(uri))?.image);
}

/** Use the typed URI, or generate + locally host a metadata JSON (dev only). */
export async function resolveMetadataUri(i: { name: string; description?: string; image?: string; uri?: string }) {
  if (i.uri) return i.uri;
  if (!i.image) throw new Error("Provide an Image URL or a Metadata URI");
  return (await api.createMetadata({ name: i.name, description: i.description, image: i.image })).uri;
}
