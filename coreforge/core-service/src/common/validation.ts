import { publicKey, type PublicKey } from "@metaplex-foundation/umi";
import { CoreError } from "./errors";

/** Require a valid base58, 32-byte Solana public key. */
export function parsePublicKey(value: unknown, field: string): PublicKey {
  if (typeof value !== "string" || value.trim() === "") {
    throw new CoreError("INVALID_PARAMS", `"${field}" is required`);
  }
  try {
    return publicKey(value.trim());
  } catch {
    throw new CoreError(
      "INVALID_PUBLIC_KEY",
      `"${field}" is not a valid Solana public key`
    );
  }
}

export function parseOptionalPublicKey(
  value: unknown,
  field: string
): PublicKey | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return parsePublicKey(value, field);
}

export function requireText(value: unknown, field: string, max = 200): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new CoreError("INVALID_PARAMS", `"${field}" is required`);
  }
  const text = value.trim();
  if (text.length > max) {
    throw new CoreError(
      "INVALID_PARAMS",
      `"${field}" must be at most ${max} characters`
    );
  }
  return text;
}

export function optionalText(
  value: unknown,
  field: string,
  max = 200
): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return requireText(value, field, max);
}

const URI_PATTERN = /^(https?:\/\/|ipfs:\/\/|ar:\/\/)\S+$/i;

/** Metadata URIs may be http(s), ipfs:// or ar://. */
export function parseUri(value: unknown, field: string): string {
  const uri = requireText(value, field, 400);
  if (!URI_PATTERN.test(uri)) {
    throw new CoreError(
      "INVALID_PARAMS",
      `"${field}" must start with http://, https://, ipfs:// or ar://`
    );
  }
  return uri;
}

export function parseOptionalUri(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return parseUri(value, field);
}

export function parseBoolean(
  value: unknown,
  field: string,
  fallback?: boolean
): boolean {
  if (value === undefined || value === null) {
    if (fallback !== undefined) return fallback;
    throw new CoreError("INVALID_PARAMS", `"${field}" is required`);
  }
  if (typeof value !== "boolean") {
    throw new CoreError("INVALID_PARAMS", `"${field}" must be a boolean`);
  }
  return value;
}

/** Positive integer lamports (as number or numeric string). */
export function parseLamports(value: unknown, field: string): bigint {
  let n: bigint;
  try {
    if (typeof value === "number" && Number.isInteger(value)) n = BigInt(value);
    else if (typeof value === "string" && /^\d+$/.test(value.trim())) n = BigInt(value.trim());
    else throw new Error();
  } catch {
    throw new CoreError("INVALID_PARAMS", `"${field}" must be a positive integer (lamports)`);
  }
  if (n <= 0n) {
    throw new CoreError("INVALID_PARAMS", `"${field}" must be greater than zero`);
  }
  return n;
}

/** Ensure a request body is a plain object. */
export function requireObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new CoreError("INVALID_PARAMS", "Request body must be a JSON object");
  }
  return value as Record<string, unknown>;
}
