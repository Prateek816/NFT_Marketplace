import type { AssetDto, Balance, CollectionDto, Health, PluginState, PreparedTransaction, SendResult } from "../types";

export class ApiError extends Error {
  constructor(message: string, public code: string, public details?: { logs?: string[] }) {
    super(message);
  }
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Cannot reach the CoreForge API. Is the backend running?", "NETWORK");
  }
  let json: any = null;
  try { json = await res.json(); } catch { /* not JSON */ }
  if (!json || json.ok !== true) {
    const e = json?.error ?? { code: "HTTP_" + res.status, message: `Request failed (${res.status})` };
    throw new ApiError(e.message, e.code, e.details);
  }
  return json.data as T;
}

const get = <T>(p: string) => request<T>("GET", p);
const post = <T>(p: string, b: unknown = {}) => request<T>("POST", p, b);
export type Body = Record<string, unknown>;

export const api = {
  health: () => get<Health>("/api/health"),
  balance: (address: string) => get<Balance>(`/api/wallet/${address}/balance`),
  sendTx: (transaction: string, lastValidBlockHeight?: number) => post<SendResult>("/api/tx/send", { transaction, lastValidBlockHeight }),
  createMetadata: (b: { name: string; description?: string; image: string }) => post<{ uri: string }>("/api/metadata", b),

  assetsByOwner: (owner: string) => get<AssetDto[]>(`/api/assets?owner=${owner}`),
  asset: (address: string) => get<AssetDto>(`/api/assets/${address}`),
  collectionsByAuthority: (a: string) => get<CollectionDto[]>(`/api/collections?updateAuthority=${a}`),
  collection: (address: string) => get<CollectionDto>(`/api/collections/${address}`),
  collectionAssets: (address: string) => get<AssetDto[]>(`/api/collections/${address}/assets`),
  pluginState: (address: string) => get<PluginState>(`/api/plugins/${address}`),

  /** Any transaction-building endpoint, e.g. "/api/assets/create". */
  build: (path: string, body: Body) => post<PreparedTransaction>(path, body),
};
