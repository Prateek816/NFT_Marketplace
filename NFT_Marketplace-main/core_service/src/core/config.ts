/**
 * Runtime configuration for the reusable core layer.
 *
 * Values are read lazily so that this module can be imported by any
 * service (Express, a worker, a script) without side effects.
 * Loading a `.env` file is the responsibility of the entry point
 * (see `../server.ts`).
 */

export const CLUSTER = "devnet" as const;
export const DEFAULT_RPC_URL = "https://api.devnet.solana.com";

export function getRpcUrl(): string {
  return process.env.SOLANA_RPC_URL?.trim() || DEFAULT_RPC_URL;
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=${CLUSTER}`;
}

export function explorerAddressUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}?cluster=${CLUSTER}`;
}
