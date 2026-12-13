import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config";

/**
 * Tiny content-addressed store for NFT metadata JSON, so the UI works without
 * an Arweave/IPFS upload. DEVELOPMENT ONLY: the URI points at this server
 * (e.g. http://localhost:3001/metadata/<hash>.json), so explorers and other
 * wallets cannot resolve it. Paste a real hosted URI for anything public.
 */
const FILE_PATTERN = /^[a-f0-9]{32}\.json$/;

export async function saveMetadata(json: Record<string, unknown>): Promise<string> {
  const body = JSON.stringify(json, null, 2);
  const file = createHash("sha256").update(body).digest("hex").slice(0, 32) + ".json";
  await mkdir(env.metadataDir, { recursive: true });
  await writeFile(join(env.metadataDir, file), body, "utf-8");
  return file;
}

export async function readMetadata(file: string): Promise<string | null> {
  if (!FILE_PATTERN.test(file)) return null;
  try {
    return await readFile(join(env.metadataDir, file), "utf-8");
  } catch {
    return null;
  }
}
