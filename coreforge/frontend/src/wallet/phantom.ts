// Minimal typings for the Phantom injected provider.
import type { VersionedTransaction } from "@solana/web3.js";

export interface PhantomProvider {
  isPhantom?: boolean;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
  signTransaction(tx: VersionedTransaction): Promise<VersionedTransaction>;
  on(event: "disconnect" | "accountChanged", cb: (arg?: { toString(): string } | null) => void): void;
  off?(event: string, cb: (...a: unknown[]) => void): void;
}

declare global {
  interface Window {
    phantom?: { solana?: PhantomProvider };
    solana?: PhantomProvider;
  }
}

export function getPhantom(): PhantomProvider | null {
  const p = window.phantom?.solana ?? window.solana;
  return p?.isPhantom ? p : null;
}

export class UserRejected extends Error {}
