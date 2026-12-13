// Small DOM helpers: element builder, toasts, busy overlay, confirm dialog, metadata images.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const clear = (el) => { el.replaceChildren(); return el; };
export const short = (k) => (k && k.length > 12 ? k.slice(0, 5) + '…' + k.slice(-5) : k || '');
export const explorerAddr = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;

export function toast(message, type = 'info', ms = 6000) {
  const t = h('div', { class: 'toast ' + type, text: message });
  $('#toasts').append(t);
  setTimeout(() => t.remove(), ms);
}

export function showBusy(text) { $('#busyText').textContent = text; $('#busy').classList.remove('hidden'); }
export function hideBusy() { $('#busy').classList.add('hidden'); }

export function confirmDialog({ title, message, confirmText = 'Confirm' }) {
  const dlg = $('#confirmDlg');
  $('#confirmTitle').textContent = title;
  $('#confirmMsg').textContent = message;
  $('#confirmOk').textContent = confirmText;
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'), { once: true });
    dlg.returnValue = 'cancel';
    dlg.showModal();
  });
}

/** Clickable address that copies to clipboard. */
export function addr(a) {
  return h('span', { class: 'addr', title: 'Click to copy', onclick: () => { navigator.clipboard?.writeText(a); toast('Address copied', 'ok', 1500); } }, a);
}

export function link(href, text) { return h('a', { href, target: '_blank', rel: 'noopener' }, text); }

// ---- metadata / images ------------------------------------------------------
export function resolveUri(uri) {
  if (!uri) return null;
  if (uri.startsWith('ipfs://')) return 'https://ipfs.io/ipfs/' + uri.slice(7);
  if (uri.startsWith('ar://')) return 'https://arweave.net/' + uri.slice(5);
  return /^https?:\/\//i.test(uri) ? uri : null;
}
const metaCache = new Map();
export async function loadMetadata(uri) {
  const url = resolveUri(uri);
  if (!url) return null;
  if (!metaCache.has(url)) {
    metaCache.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return metaCache.get(url);
}
export async function applyImage(el, uri) {
  const meta = await loadMetadata(uri);
  const img = resolveUri(meta?.image);
  if (img) { el.style.backgroundImage = `url("${img.replace(/"/g, '%22')}")`; el.textContent = ''; }
}

export function nftCard(dto, actions = []) {
  const img = h('div', { class: 'img', text: 'no image' });
  applyImage(img, dto.uri);
  return h('div', { class: 'nft' }, img,
    h('div', { class: 'body' },
      h('div', { class: 'name', title: dto.name, text: dto.name }),
      addr(dto.address),
      dto.frozen ? h('div', {}, h('span', { class: 'pill warn', text: 'frozen' })) : null,
      actions.length ? h('div', { class: 'actions' }, actions.map((a) => h('button', { onclick: () => a.run(dto), text: a.label }))) : null));
}

function authorityText(a) {
  if (!a) return '—';
  const who = a.resolved ? ` → ${short(a.resolved)}` : '';
  return a.type + who;
}

/** Detailed asset view: owner and update authority are shown separately. */
export function renderAssetDetail(container, dto) {
  clear(container);
  const rows = [
    ['Address', h('span', {}, addr(dto.address), link(dto.explorerUrl, 'Explorer ↗'))],
    ['Name', dto.name],
    ['Metadata URI', dto.uri],
    ['Owner', addr(dto.owner)],
    ['Update authority', h('span', {}, h('span', { class: 'pill', text: dto.updateAuthority.type }), dto.updateAuthority.address ? addr(dto.updateAuthority.address) : '')],
    ['Collection', dto.collection ? h('span', {}, dto.collection.name || '', ' ', addr(dto.collection.address), dto.collection.updateAuthority ? h('div', { class: 'hint' }, 'Collection update authority: ' + dto.collection.updateAuthority) : null) : 'none'],
    ['Frozen', dto.frozen ? 'yes' : 'no'],
    ['Plugins', dto.plugins.length ? dto.plugins.map((p) => h('div', {}, h('span', { class: 'pill', text: p.name }), 'authority: ' + authorityText(p.authority), ' ', h('small', { class: 'hint', text: JSON.stringify(p.data) }))) : 'none'],
  ];
  const img = h('div', { class: 'nft' }, h('div', { class: 'img', text: 'no image' }));
  applyImage(img.firstChild, dto.uri);
  container.append(h('div', { style: 'display:grid;grid-template-columns:160px 1fr;gap:16px;margin-top:12px' }, img,
    h('table', { class: 'kv' }, rows.map(([k, v]) => h('tr', {}, h('th', { text: k }), h('td', {}, v))))));
}

export function resultBox(el, { ok, title, lines = [] }) {
  clear(el);
  el.append(h('div', { class: 'result' + (ok ? '' : ' err') }, h('b', { text: title }), lines.map((l) => h('div', {}, l))));
}
