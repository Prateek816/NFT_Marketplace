import { requireText, optionalText, parseUri } from "../common/validation";

export interface MetadataInput {
  name: string;
  description?: string;
  image: string;
  externalUrl?: string;
}

/**
 * Build a standard NFT metadata JSON document (pure function, no I/O).
 * Hosting it somewhere (Arweave/IPFS/your server) is up to the caller.
 */
export function buildMetadataJson(input: unknown): Record<string, unknown> {
  const body = (input ?? {}) as Record<string, unknown>;
  const name = requireText(body.name, "name", 100);
  const description = optionalText(body.description, "description", 1000);
  const image = parseUri(body.image, "image");
  const externalUrl = body.externalUrl ? parseUri(body.externalUrl, "externalUrl") : undefined;

  return {
    name,
    ...(description ? { description } : {}),
    image,
    ...(externalUrl ? { external_url: externalUrl } : {}),
    properties: { files: [{ uri: image }], category: "image" },
  };
}
