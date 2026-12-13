import { VersionedTransaction } from "@solana/web3.js";
import { getPhantom, UserRejected } from "../wallet/phantom";
import type { PreparedTransaction, SendResult } from "../types";
import { api } from "./api";

const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
};

/**
 * Have Phantom sign a server-built transaction, then relay it.
 * The server never sees a private key — it only forwards the signed bytes.
 */
export async function signAndSend(
  prepared: PreparedTransaction,
  connectedWallet: string,
  onStatus: (s: string) => void = () => {}
): Promise<SendResult> {
  const provider = getPhantom();
  if (!provider) throw new Error("Phantom wallet not found");
  if (prepared.signer !== connectedWallet) throw new Error("Wallet changed since this transaction was built. Please retry.");

  const tx = VersionedTransaction.deserialize(b64ToBytes(prepared.transaction));
  onStatus("Approve the transaction in Phantom…");
  let signed: VersionedTransaction;
  try {
    signed = await provider.signTransaction(tx);
  } catch (e) {
    const err = e as { code?: number; message?: string };
    if (err?.code === 4001 || /reject|denied|cancel/i.test(err?.message ?? "")) {
      throw new UserRejected("You rejected the transaction in Phantom. Nothing was sent.");
    }
    throw e;
  }
  onStatus("Sending and confirming on Devnet…");
  return api.sendTx(bytesToB64(signed.serialize()), prepared.lastValidBlockHeight);
}
