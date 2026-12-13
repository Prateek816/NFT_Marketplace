import { api } from './api.js';
import { getWallet } from './wallet.js';
import { runTx } from './tx.js';
import { $, clear, confirmDialog, h, nftCard, renderAssetDetail, resultBox, toast } from './ui.js';

let owned = [];

/** Resolve the metadata URI: use the typed one, or generate + host JSON locally. */
export async function resolveMetadataUri({ name, description, image, uri }) {
  if (uri) return uri;
  if (!image) throw new Error('Provide an Image URL or a Metadata URI');
  return (await api.post('/api/metadata', { name, description, image })).uri;
}

const form = (id) => $(id);
const val = (f, n) => f.elements[n].value.trim();

function fillTarget(formId, address) {
  const f = form(formId);
  f.elements[f.elements.asset ? 'asset' : 0].value = address;
  f.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

export async function refreshOwnedAssets() {
  const wallet = getWallet();
  const grid = clear($('#myAssets'));
  const list = clear($('#assetList'));
  if (!wallet) return;
  grid.append(h('p', { class: 'hint', text: 'Loading…' }));
  try {
    owned = await api.get('/api/assets?owner=' + wallet);
  } catch (e) {
    clear(grid).append(h('p', { class: 'hint', text: 'Could not load assets: ' + e.message }));
    return;
  }
  clear(grid);
  if (!owned.length) grid.append(h('p', { class: 'hint', text: 'No assets owned by this wallet yet.' }));
  for (const a of owned) {
    list.append(h('option', { value: a.address }, a.name));
    grid.append(nftCard(a, [
      { label: 'Inspect', run: (d) => { form('#fetchAssetForm').elements.address.value = d.address; showAsset(d.address); } },
      { label: 'Update', run: (d) => fillTarget('#updateAssetForm', d.address) },
      { label: 'Transfer', run: (d) => fillTarget('#transferAssetForm', d.address) },
      { label: 'Burn', run: (d) => fillTarget('#burnAssetForm', d.address) },
    ]));
  }
}

export async function refreshCollectionSelect() {
  const sel = $('#createAssetCollection');
  sel.replaceChildren(h('option', { value: '' }, '— none —'));
  const wallet = getWallet();
  if (!wallet) return;
  try {
    const cols = await api.get('/api/collections?updateAuthority=' + wallet);
    cols.forEach((c) => sel.append(h('option', { value: c.address }, `${c.name} (${c.address.slice(0, 6)}…)`)));
  } catch { /* optional */ }
}

async function showAsset(address) {
  const box = $('#assetDetail');
  try {
    renderAssetDetail(box, await api.get('/api/assets/' + address));
  } catch (e) {
    resultBox(box, { ok: false, title: 'Fetch failed', lines: [e.message] });
  }
}

export function initAssets() {
  form('#createAssetForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const out = $('#createAssetResult') || f.appendChild(h('div', { id: 'createAssetResult', class: 'span2' }));
    const name = val(f, 'name');
    const r = await runTx('Create asset', async (wallet) => {
      const uri = await resolveMetadataUri({ name, description: val(f, 'description'), image: val(f, 'image'), uri: val(f, 'uri') });
      return api.post('/api/assets/create', { wallet, name, uri, collection: val(f, 'collection') || undefined });
    }, out);
    if (r) { f.reset(); refreshOwnedAssets(); }
  });

  $('#refreshAssets').addEventListener('click', refreshOwnedAssets);

  form('#fetchAssetForm').addEventListener('submit', (ev) => { ev.preventDefault(); showAsset(val(ev.target, 'address')); });

  form('#updateAssetForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const name = val(f, 'name'), uri = val(f, 'uri');
    if (!name && !uri) return toast('Enter a new name and/or URI', 'err');
    const out = f.querySelector('.res') || f.appendChild(h('div', { class: 'span2 res' }));
    const r = await runTx('Update asset', (wallet) => api.post('/api/assets/update', { wallet, asset: val(f, 'asset'), name: name || undefined, uri: uri || undefined }), out);
    if (r) refreshOwnedAssets();
  });

  form('#transferAssetForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const out = f.querySelector('.res') || f.appendChild(h('div', { class: 'span2 res' }));
    const r = await runTx('Transfer asset', (wallet) => api.post('/api/assets/transfer', { wallet, asset: val(f, 'asset'), newOwner: val(f, 'newOwner') }), out);
    if (r) refreshOwnedAssets();
  });

  form('#burnAssetForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const asset = val(f, 'asset');
    let label = asset;
    try { label = `${(await api.get('/api/assets/' + asset)).name} (${asset})`; } catch (e) { return toast(e.message, 'err'); }
    const yes = await confirmDialog({
      title: 'Burn this NFT?',
      message: `${label}\n\nThis permanently destroys the asset and cannot be undone.`,
      confirmText: 'Yes, burn it',
    });
    if (!yes) return;
    const out = f.parentElement.querySelector('.res') || f.parentElement.appendChild(h('div', { class: 'res' }));
    const r = await runTx('Burn asset', (wallet) => api.post('/api/assets/burn', { wallet, asset, confirm: true }), out);
    if (r) { f.reset(); refreshOwnedAssets(); }
  });
}
