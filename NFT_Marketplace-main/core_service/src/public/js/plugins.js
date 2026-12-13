import { api } from './api.js';
import { runTx } from './tx.js';
import { resolveMetadataUri } from './assets.js';
import { $, addr, clear, confirmDialog, h, short, toast } from './ui.js';

const P = '/api/plugins';

// Field definitions used by the operation forms below.
const F = {
  delegate: { name: 'delegate', ph: 'Delegate wallet address' },
  newOwner: { name: 'newOwner', ph: 'Recipient wallet address' },
  message: { name: 'message', ph: 'Autograph message (max 100 chars)' },
  signer: { name: 'signer', ph: 'Autograph signer address to remove' },
  recipient: { name: 'recipient', ph: 'Recipient wallet address' },
  sol: { name: 'sol', ph: 'Amount in SOL (e.g. 0.001)' },
  frozen: { name: 'frozen', select: [['false', 'frozen = false'], ['true', 'frozen = true']] },
  kind: { name: 'kind', select: [['FreezeExecute', 'FreezeExecute (owner-managed)'], ['PermanentFreezeExecute', 'PermanentFreezeExecute']] },
  name: { name: 'name', ph: 'New asset name' },
  image: { name: 'image', ph: 'Image URL' },
  uri: { name: 'uri', ph: 'Metadata URI (optional)' },
};

// who = the wallet that must sign, per Metaplex Core's authority rules.
const PANELS = [
  {
    title: 'Autograph',
    blurb: 'Owner-managed plugin that stores signed messages from wallets on an asset.',
    ops: [
      { label: 'Enable plugin', path: '/autograph/enable', who: 'Asset OWNER' },
      { label: 'Add my autograph', path: '/autograph/sign', fields: ['message'], who: 'The AUTOGRAPHING wallet (connected wallet becomes the signer address)' },
      { label: 'Remove autograph', path: '/autograph/remove', fields: ['signer'], who: 'Asset OWNER (the program decides who else may remove)' },
    ],
  },
  {
    title: 'Transfer Delegate',
    blurb: 'Lets a delegate transfer the asset. The delegate resets when the asset changes owner.',
    ops: [
      { label: 'Add plugin + delegate', path: '/transfer-delegate/add', fields: ['delegate'], who: 'Asset OWNER' },
      { label: 'Change delegate', path: '/transfer-delegate/approve', fields: ['delegate'], who: 'CURRENT plugin authority (owner by default)' },
      { label: 'Transfer as delegate', path: '/transfer-delegate/transfer', fields: ['newOwner'], who: 'The TRANSFER DELEGATE wallet — switch Phantom to the delegate account' },
      { label: 'Revoke delegate', path: '/transfer-delegate/revoke', who: 'Current plugin authority (owner or delegate)' },
    ],
  },
  {
    title: 'Freeze Delegate',
    blurb: 'While frozen the asset cannot be transferred or burned. Freeze and thaw are signed by the plugin authority.',
    ops: [
      { label: 'Add plugin', path: '/freeze-delegate/add', fields: ['frozen', 'delegate'], who: 'Asset OWNER (delegate optional)' },
      { label: 'Assign delegate', path: '/freeze-delegate/approve', fields: ['delegate'], who: 'CURRENT plugin authority (owner by default)' },
      { label: 'Freeze', path: '/freeze-delegate/freeze', who: 'FREEZE DELEGATE (owner unless a delegate was assigned)' },
      { label: 'Thaw', path: '/freeze-delegate/thaw', who: 'FREEZE DELEGATE (owner unless a delegate was assigned)' },
      { label: 'Revoke delegate', path: '/freeze-delegate/revoke', who: 'Current plugin authority (owner or delegate)' },
    ],
  },
  {
    title: 'Freeze Execute',
    blurb: 'Does NOT block transfers or burns. It blocks Core\'s Execute instruction — i.e. what the asset\'s own PDA wallet can do. FreezeExecute is owner-managed; PermanentFreezeExecute can only be set when an asset is created, is controlled by the update authority and cannot be removed.',
    ops: [
      { label: 'Create asset w/ PermanentFreezeExecute', path: '/freeze-execute/create-permanent', special: 'createPermanent', fields: ['name', 'image', 'uri', 'frozen'], noAsset: true, who: 'Connected wallet pays; becomes owner + update authority' },
      { label: 'Add FreezeExecute', path: '/freeze-execute/add', fields: ['frozen'], who: 'Asset OWNER' },
      { label: 'Freeze / thaw Execute', path: '/freeze-execute/set', fields: ['kind', 'frozen'], who: 'FreezeExecute: OWNER · PermanentFreezeExecute: UPDATE AUTHORITY' },
      { label: 'Execute: send SOL from asset PDA', path: '/freeze-execute/execute', fields: ['recipient', 'sol'], special: 'execute', who: 'Asset OWNER — fails on-chain while Execute is frozen. Fund the PDA (shown above) with a little Devnet SOL first.' },
    ],
  },
  {
    title: 'Burn Delegate',
    blurb: 'Lets a delegate permanently burn the asset.',
    ops: [
      { label: 'Add plugin + delegate', path: '/burn-delegate/add', fields: ['delegate'], who: 'Asset OWNER' },
      { label: 'Change delegate', path: '/burn-delegate/approve', fields: ['delegate'], who: 'CURRENT plugin authority (owner by default)' },
      { label: 'Burn as delegate', path: '/burn-delegate/burn', danger: true, who: 'The BURN DELEGATE wallet — switch Phantom to the delegate account. Irreversible.' },
      { label: 'Revoke delegate', path: '/burn-delegate/revoke', who: 'Current plugin authority (owner or delegate)' },
    ],
  },
];

function fieldEl(key) {
  const d = F[key];
  if (d.select) return h('select', { name: d.name }, d.select.map(([v, t]) => h('option', { value: v }, t)));
  return h('input', { name: d.name, placeholder: d.ph });
}

function opRow(op, panelOut) {
  const inputs = (op.fields || []).map(fieldEl);
  const btn = h('button', { class: op.danger ? 'danger' : 'primary', type: 'submit', text: op.label });
  const form = h('form', { class: 'op' },
    h('div', {}, btn),
    h('div', {}, h('div', { class: 'fields' }, inputs), h('div', { class: 'who', text: 'Signer: ' + op.who })));

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const body = {};
    for (const el of form.querySelectorAll('input,select')) if (el.value.trim() !== '') body[el.name] = el.value.trim();
    if (!op.noAsset) {
      body.asset = $('#pluginAsset').value.trim();
      if (!body.asset) return toast('Enter the target asset address above first', 'err');
    }
    if ('frozen' in body) body.frozen = body.frozen === 'true';
    if (op.danger) {
      const yes = await confirmDialog({ title: 'Burn this NFT?', message: `${body.asset}\n\nThis permanently destroys the asset and cannot be undone.`, confirmText: 'Yes, burn it' });
      if (!yes) return;
      body.confirm = true;
    }
    const r = await runTx(op.label, async (wallet) => {
      body.wallet = wallet;
      if (op.special === 'execute') {
        const sol = Number(body.sol);
        if (!(sol > 0)) throw new Error('Enter a SOL amount greater than 0');
        body.lamports = Math.round(sol * 1e9);
        delete body.sol;
      }
      if (op.special === 'createPermanent') {
        body.uri = await resolveMetadataUri({ name: body.name, description: '', image: body.image, uri: body.uri });
        delete body.image;
      }
      return api.post(P + op.path, body);
    }, panelOut);
    if (r) loadState($('#pluginAsset').value.trim());
  });
  return form;
}

function renderPanels() {
  const root = clear($('#pluginPanels'));
  for (const panel of PANELS) {
    const out = h('div');
    root.append(h('div', { class: 'card' }, h('h2', { text: panel.title }), h('p', { class: 'hint', text: panel.blurb }), panel.ops.map((o) => opRow(o, out)), out));
  }
}

export async function loadState(address) {
  const box = clear($('#pluginState'));
  if (!address) return;
  try {
    const { asset, assetSigner } = await api.get(`${P}/${address}`);
    box.append(h('table', { class: 'kv' },
      h('tr', {}, h('th', { text: 'Asset' }), h('td', {}, asset.name, ' ', addr(asset.address))),
      h('tr', {}, h('th', { text: 'Owner' }), h('td', {}, addr(asset.owner))),
      h('tr', {}, h('th', { text: 'Update authority' }), h('td', {}, h('span', { class: 'pill', text: asset.updateAuthority.type }), asset.updateAuthority.address ? addr(asset.updateAuthority.address) : '')),
      h('tr', {}, h('th', { text: 'Frozen' }), h('td', { text: asset.frozen ? 'yes' : 'no' })),
      h('tr', {}, h('th', { text: 'Asset PDA wallet' }), h('td', {}, addr(assetSigner))),
      h('tr', {}, h('th', { text: 'Plugins' }), h('td', {}, asset.plugins.length
        ? asset.plugins.map((p) => h('div', {}, h('span', { class: 'pill', text: p.name }),
            `authority: ${p.authority.type}${p.authority.resolved ? ' (' + short(p.authority.resolved) + ')' : ''} `,
            h('small', { class: 'hint', text: JSON.stringify(p.data) })))
        : 'none'))));
  } catch (e) {
    box.append(h('div', { class: 'result err', text: e.message }));
  }
}

export function initPlugins() {
  renderPanels();
  $('#pluginLoadForm').addEventListener('submit', (ev) => { ev.preventDefault(); loadState($('#pluginAsset').value.trim()); });
}
