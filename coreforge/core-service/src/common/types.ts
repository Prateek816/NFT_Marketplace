/** An unsigned (wallet-unsigned) transaction ready for Phantom to sign. */
export interface PreparedTransaction {
  /** Base64 serialized transaction. Missing only the wallet's signature. */
  transaction: string;
  blockhash: string;
  lastValidBlockHeight: number;
  /** The wallet that must sign (and pays the fee). */
  signer: string;
  /** Human readable summary of what the transaction does. */
  description: string;
  /** Who must authorize this, in plain words (shown in the UI). */
  authorityNote?: string;
  /** Addresses created / touched by this transaction (e.g. new asset). */
  addresses?: Record<string, string>;
}

export interface SendResult {
  signature: string;
  explorerUrl: string;
}
