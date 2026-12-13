// One place that runs "build -> Phantom signs -> relay -> report".
import { getWallet, signAndSend, UserRejected } from './wallet.js';
import { h, hideBusy, link, resultBox, showBusy, toast } from './ui.js';

/**
 * @param label   short name for status text
 * @param build   async (wallet) => PreparedTransaction (calls the API)
 * @param out     optional element to show the result in
 * @returns       { prepared, sent } or null on failure/cancel
 */
export async function runTx(label, build, out) {
  const wallet = getWallet();
  if (!wallet) { toast('Connect your wallet first', 'err'); return null; }
  try {
    showBusy(`${label}: preparing…`);
    const prepared = await build(wallet);
    showBusy(`${prepared.description}\n${prepared.authorityNote || ''}`);
    const sent = await signAndSend(prepared, (s) => showBusy(`${prepared.description}\n${s}`));
    toast(`${label}: confirmed`, 'ok');
    if (out) {
      const lines = [h('span', {}, 'Signature: ', sent.signature), link(sent.explorerUrl, 'View on Solana Explorer ↗')];
      for (const [k, v] of Object.entries(prepared.addresses || {})) lines.push(`${k}: ${v}`);
      resultBox(out, { ok: true, title: `✓ ${label} succeeded`, lines });
    }
    return { prepared, sent };
  } catch (e) {
    const rejected = e instanceof UserRejected;
    toast(`${label}: ${e.message}`, rejected ? 'info' : 'err', 9000);
    if (out) resultBox(out, { ok: false, title: rejected ? 'Cancelled' : `✗ ${label} failed`, lines: [e.message, ...(e.details?.logs ? ['Program logs: ' + e.details.logs.slice(-3).join(' | ')] : [])] });
    return null;
  } finally {
    hideBusy();
  }
}
