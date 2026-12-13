import { api } from './api.js';
import { getWallet } from './wallet.js';
import { runTx } from './tx.js';
import { resolveMetadataUri, refreshCollectionSelect } from './assets.js';
import { $, addr, applyImage, clear, h, link, nftCard, resultBox, toast } from './ui.js';

const val = (f, n) => f.elements[n].value.trim();

async function showCollection(address) {
  const box = clear($('#collectionDetail'));
  const gallery = clear($('#collectionAssets'));
  $('#collectionAssetsTitle').classList.add('hidden');
  try {
    const c = await api.get('/api/collections/' + address);
    const img = h('div', { class: 'nft' }, h('div', { class: 'img', text: 'no image' }));
    applyImage(img.firstChild, c.uri);
    const rows = [
      ['Address', h('span', {}, addr(c.address), link(c.explorerUrl, 'Explorer ↗'))],
      ['Name', c.name], ['Metadata URI', c.uri],
      ['Update authority', addr(c.updateAuthority)],
      ['Assets minted / current', `${c.numMinted} / ${c.currentSize}`],
      ['Plugins', c.plugins.length ? c.plugins.map((p) => h('span', { class: 'pill', text: p.name })) : 'none'],
    ];
    box.append(h('div', { style: 'display:grid;grid-template-columns:160px 1fr;gap:16px;margin-top:12px' }, img,
      h('table', { class: 'kv' }, rows.map(([k, v]) => h('tr', {}, h('th', { text: k }), h('td', {}, v))))));
    $('#updateCollectionAddr').value = c.address;

    const assets = await api.get(`/api/collections/${address}/assets`);
    $('#collectionAssetsTitle').classList.remove('hidden');
    if (!assets.length) gallery.append(h('p', { class: 'hint', text: 'No assets in this collection yet.' }));
    assets.forEach((a) => gallery.append(nftCard(a)));
  } catch (e) {
    resultBox(box, { ok: false, title: 'Fetch failed', lines: [e.message] });
  }
}

export async function refreshCollections() {
  const list = clear($('#myCollections'));
  const wallet = getWallet();
  if (!wallet) return;
  try {
    const cols = await api.get('/api/collections?updateAuthority=' + wallet);
    if (!cols.length) list.append(h('p', { class: 'hint', text: 'No collections yet.' }));
    cols.forEach((c) => list.append(h('div', { class: 'item' },
      h('span', {}, h('b', { text: c.name }), ' ', addr(c.address)),
      h('button', { onclick: () => { $('#fetchCollectionForm').elements.address.value = c.address; showCollection(c.address); }, text: 'Open' }))));
  } catch (e) {
    list.append(h('p', { class: 'hint', text: 'Could not load collections: ' + e.message }));
  }
  refreshCollectionSelect();
}

export function initCollections() {
  $('#createCollectionForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const out = f.querySelector('.res') || f.appendChild(h('div', { class: 'span2 res' }));
    const name = val(f, 'name');
    const r = await runTx('Create collection', async (wallet) => {
      const uri = await resolveMetadataUri({ name, description: val(f, 'description'), image: val(f, 'image'), uri: val(f, 'uri') });
      return api.post('/api/collections/create', { wallet, name, uri });
    }, out);
    if (r) { f.reset(); refreshCollections(); }
  });

  $('#refreshCollections').addEventListener('click', refreshCollections);
  $('#fetchCollectionForm').addEventListener('submit', (ev) => { ev.preventDefault(); showCollection(val(ev.target, 'address')); });

  $('#updateCollectionForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const name = val(f, 'name'), uri = val(f, 'uri');
    if (!name && !uri) return toast('Enter a new name and/or URI', 'err');
    const out = f.querySelector('.res') || f.appendChild(h('div', { class: 'span2 res' }));
    const r = await runTx('Update collection', (wallet) => api.post('/api/collections/update', { wallet, collection: val(f, 'collection'), name: name || undefined, uri: uri || undefined }), out);
    if (r) refreshCollections();
  });
}
