// Shapes returned by the backend (mirror of @coreforge/core-service DTOs).
export interface PreparedTransaction {
  transaction: string;
  blockhash: string;
  lastValidBlockHeight: number;
  signer: string;
  description: string;
  authorityNote?: string;
  addresses?: Record<string, string>;
}
export interface SendResult { signature: string; explorerUrl: string }

export interface AuthorityDto { type: string; address: string | null; resolved: string | null }
export interface PluginDto { name: string; key: string; authority: AuthorityDto; data: unknown }
export interface CollectionRefDto { address: string; name?: string; updateAuthority?: string }

export interface AssetDto {
  address: string;
  explorerUrl: string;
  name: string;
  uri: string;
  owner: string;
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
export interface Health { status: string; cluster: string; rpcUrl: string; rpcReachable: boolean }
export interface Balance { address: string; lamports: string; sol: number }
export interface PluginState { asset: AssetDto; assetSigner: string }

/** What a result panel shows after a transaction. */
export interface TxView { ok: boolean; title: string; lines: string[]; explorerUrl?: string }
