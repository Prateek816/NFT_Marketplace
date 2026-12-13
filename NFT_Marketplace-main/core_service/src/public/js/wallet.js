// Phantom connection + signing. Only the connected wallet ever signs; the server holds no keys.
import { api } from './api.js';

let provider = null;
let publicKey = null;
const listeners = new Set();

export const onWalletChange = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((fn) => fn(publicKey));
export const getWallet = () => publicKey;

export function getProvider() {
  const p = window.phantom?.solana ?? window.solana;
  return p?.isPhantom ? p : null;
}

export async function connectWallet({ silent = false } = {}) {
  provider = getProvider();
  if (!provider) throw new Error('Phantom wallet not found. Install it from https://phantom.app');
  const res = await provider.connect(silent ? { onlyIfTrusted: true } : undefined);
  publicKey = res.publicKey.toString();
  provider.removeAllListeners?.('disconnect');
  provider.removeAllListeners?.('accountChanged');
  provider.on('disconnect', () => { publicKey = null; emit(); });
  provider.on('accountChanged', (pk) => { publicKey = pk ? pk.toString() : null; emit(); });
  emit();
  return publicKey;
}

export async function disconnectWallet() {
  try { await provider?.disconnect(); } catch { /* ignore */ }
  publicKey = null;
  emit();
}

const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const bytesToB64 = (bytes) => { let s = ''; bytes.forEach((b) => (s += String.fromCharCode(b))); return btoa(s); };

export class UserRejected extends Error {}

/**
 * Take an unsigned transaction from the server, have Phantom sign it,
 * then relay it. Returns { signature, explorerUrl }.
 */
export async function signAndSend(prepared, onStatus = () => {}) {
  if (!provider || !publicKey) throw new Error('Wallet is not connected');
  if (prepared.signer !== publicKey) {
    throw new Error('Wallet changed since this transaction was built. Please retry.');
  }
  const tx = solanaWeb3.VersionedTransaction.deserialize(b64ToBytes(prepared.transaction));
  let signed;
  onStatus('Approve the transaction in Phantom…');
  try {
    signed = await provider.signTransaction(tx);
  } catch (e) {
    if (e?.code === 4001 || /reject|denied|cancel/i.test(e?.message || '')) {
      throw new UserRejected('You rejected the transaction in Phantom. Nothing was sent.');
    }
    throw e;
  }
  onStatus('Sending and confirming on Devnet…');
  return api.post('/api/tx/send', {
    transaction: bytesToB64(signed.serialize()),
    lastValidBlockHeight: prepared.lastValidBlockHeight,
  });
}
