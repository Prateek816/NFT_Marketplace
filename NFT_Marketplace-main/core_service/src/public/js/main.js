import { api } from './api.js';
import { connectWallet, disconnectWallet, getProvider, getWallet, onWalletChange } from './wallet.js';
import { initAssets, refreshCollectionSelect, refreshOwnedAssets } from './assets.js';
import { initCollections, refreshCollections } from './collections.js';
import { initPlugins } from './plugins.js';
import { $, clear, short, toast } from './ui.js';

// ---- navigation ------------------------------------------------------------
document.querySelectorAll('.nav-btn').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('hidden', v.id !== 'view-' + btn.dataset.view));
  }));

// ---- wallet UI -------------------------------------------------------------
async function updateBalance(pk) {
  try {
    const b = await api.get(`/api/wallet/${pk}/balance`);
    $('#walletBalance').textContent = `${b.sol.toFixed(4)} SOL (Devnet)`;
  } catch { $('#walletBalance').textContent = ''; }
}

function render(pk) {
  const on = !!pk;
  $('#walletDot').className = 'dot ' + (on ? 'on' : 'off');
  $('#walletText').textContent = on ? pk : 'Wallet not connected';
  $('#walletText').title = on ? 'Connected wallet public key' : '';
  $('#connectBtn').classList.toggle('hidden', on);
  $('#disconnectBtn').classList.toggle('hidden', !on);
  $('#gate').classList.toggle('hidden', on);
  $('#app').classList.toggle('hidden', !on);
  $('#walletBalance').textContent = '';
  if (on) {
    updateBalance(pk);
    refreshOwnedAssets();
    refreshCollections();
    refreshCollectionSelect();
  } else {
    clear($('#myAssets')); clear($('#myCollections')); clear($('#assetList'));
  }
}
onWalletChange(render);

$('#connectBtn').addEventListener('click', async () => {
  try { await connectWallet(); }
  catch (e) { toast(e?.code === 4001 ? 'Connection request rejected' : e.message, 'err'); }
});
$('#disconnectBtn').addEventListener('click', disconnectWallet);

// ---- init ------------------------------------------------------------------
initAssets();
initCollections();
initPlugins();
render(null);

if (!getProvider()) $('#gateHint').textContent = 'Phantom was not detected in this browser.';
else connectWallet({ silent: true }).catch(() => { /* not yet trusted: user clicks Connect */ });

api.get('/api/health').then((h) => {
  $('#rpcState').textContent = h.rpcReachable ? `RPC reachable (${h.cluster})` : 'Devnet RPC unreachable';
  if (!h.rpcReachable) toast('The server cannot reach the Solana Devnet RPC. Set SOLANA_RPC_URL if needed.', 'err', 10000);
}).catch(() => { $('#rpcState').textContent = 'server unreachable'; });
