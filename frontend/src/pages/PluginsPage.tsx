import { useState, type FormEvent } from "react";
import { api, type Body } from "../services/api";
import { resolveMetadataUri } from "../services/metadata";
import { useRunTx } from "../hooks/useRunTx";
import { Address, short } from "../components/Address";
import { ResultBox } from "../components/ResultBox";
import { useUi } from "../components/UiProvider";
import type { PluginState, TxView } from "../types";

type FieldKey = "delegate" | "newOwner" | "message" | "signer" | "recipient" | "sol" | "frozen" | "kind" | "name" | "image" | "uri";
const FIELDS: Record<FieldKey, { ph?: string; select?: [string, string][] }> = {
  delegate: { ph: "Delegate wallet address" },
  newOwner: { ph: "Recipient wallet address" },
  message: { ph: "Autograph message (max 100 chars)" },
  signer: { ph: "Autograph signer address to remove" },
  recipient: { ph: "Recipient wallet address" },
  sol: { ph: "Amount in SOL (e.g. 0.001)" },
  frozen: { select: [["false", "frozen = false"], ["true", "frozen = true"]] },
  kind: { select: [["FreezeExecute", "FreezeExecute (owner-managed)"], ["PermanentFreezeExecute", "PermanentFreezeExecute"]] },
  name: { ph: "New asset name" },
  image: { ph: "Image URL" },
  uri: { ph: "Metadata URI (optional)" },
};

interface Op {
  label: string;
  path: string;
  /** Who must sign — per Metaplex Core's authority rules. */
  who: string;
  fields?: FieldKey[];
  danger?: boolean;
  /** Operation does not target an existing asset. */
  noAsset?: boolean;
  special?: "execute" | "createPermanent";
}
interface Panel { title: string; blurb: string; ops: Op[] }

const P = "/api/plugins";
const PANELS: Panel[] = [
  { title: "Autograph", blurb: "Owner-managed plugin that stores signed messages from wallets on an asset.", ops: [
    { label: "Enable plugin", path: `${P}/autograph/enable`, who: "Asset OWNER" },
    { label: "Add my autograph", path: `${P}/autograph/sign`, fields: ["message"], who: "The AUTOGRAPHING wallet (connected wallet becomes the signer address)" },
    { label: "Remove autograph", path: `${P}/autograph/remove`, fields: ["signer"], who: "Asset OWNER (the program decides who else may remove)" },
  ] },
  { title: "Transfer Delegate", blurb: "Lets a delegate transfer the asset. The delegate resets when the asset changes owner.", ops: [
    { label: "Add plugin + delegate", path: `${P}/transfer-delegate/add`, fields: ["delegate"], who: "Asset OWNER" },
    { label: "Change delegate", path: `${P}/transfer-delegate/approve`, fields: ["delegate"], who: "CURRENT plugin authority (owner by default)" },
    { label: "Transfer as delegate", path: `${P}/transfer-delegate/transfer`, fields: ["newOwner"], who: "The TRANSFER DELEGATE wallet — switch Phantom to the delegate account" },
    { label: "Revoke delegate", path: `${P}/transfer-delegate/revoke`, who: "Current plugin authority (owner or delegate)" },
  ] },
  { title: "Freeze Delegate", blurb: "While frozen the asset cannot be transferred or burned. Freeze and thaw are signed by the plugin authority.", ops: [
    { label: "Add plugin", path: `${P}/freeze-delegate/add`, fields: ["frozen", "delegate"], who: "Asset OWNER (delegate optional)" },
    { label: "Assign delegate", path: `${P}/freeze-delegate/approve`, fields: ["delegate"], who: "CURRENT plugin authority (owner by default)" },
    { label: "Freeze", path: `${P}/freeze-delegate/freeze`, who: "FREEZE DELEGATE (owner unless a delegate was assigned)" },
    { label: "Thaw", path: `${P}/freeze-delegate/thaw`, who: "FREEZE DELEGATE (owner unless a delegate was assigned)" },
    { label: "Revoke delegate", path: `${P}/freeze-delegate/revoke`, who: "Current plugin authority (owner or delegate)" },
  ] },
  { title: "Freeze Execute", blurb: "Does NOT block transfers or burns. It blocks Core's Execute instruction — i.e. what the asset's own PDA wallet can do. FreezeExecute is owner-managed; PermanentFreezeExecute can only be set when an asset is created, is controlled by the update authority and cannot be removed.", ops: [
    { label: "Create asset w/ PermanentFreezeExecute", path: `${P}/freeze-execute/create-permanent`, special: "createPermanent", fields: ["name", "image", "uri", "frozen"], noAsset: true, who: "Connected wallet pays; becomes owner + update authority" },
    { label: "Add FreezeExecute", path: `${P}/freeze-execute/add`, fields: ["frozen"], who: "Asset OWNER" },
    { label: "Freeze / thaw Execute", path: `${P}/freeze-execute/set`, fields: ["kind", "frozen"], who: "FreezeExecute: OWNER · PermanentFreezeExecute: UPDATE AUTHORITY" },
    { label: "Execute: send SOL from asset PDA", path: `${P}/freeze-execute/execute`, special: "execute", fields: ["recipient", "sol"], who: "Asset OWNER — fails on-chain while Execute is frozen. Fund the PDA (shown above) with a little Devnet SOL first." },
  ] },
  { title: "Burn Delegate", blurb: "Lets a delegate permanently burn the asset.", ops: [
    { label: "Add plugin + delegate", path: `${P}/burn-delegate/add`, fields: ["delegate"], who: "Asset OWNER" },
    { label: "Change delegate", path: `${P}/burn-delegate/approve`, fields: ["delegate"], who: "CURRENT plugin authority (owner by default)" },
    { label: "Burn as delegate", path: `${P}/burn-delegate/burn`, danger: true, who: "The BURN DELEGATE wallet — switch Phantom to the delegate account. Irreversible." },
    { label: "Revoke delegate", path: `${P}/burn-delegate/revoke`, who: "Current plugin authority (owner or delegate)" },
  ] },
];

export function PluginsPage() {
  const [asset, setAsset] = useState("");
  const [state, setState] = useState<PluginState | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load(address = asset.trim()) {
    if (!address) return;
    setErr(null);
    try { setState(await api.pluginState(address)); } catch (e) { setState(null); setErr((e as Error).message); }
  }

  return (
    <section>
      <h1 className="view-title">Plugins</h1>
      <div className="card">
        <h2>Target asset</h2>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); void load(); }}>
          <input id="pluginAsset" list="assetList" required value={asset} onChange={(e) => setAsset(e.target.value)} placeholder="Asset public key" />
          <button type="submit">Load plugin state</button>
        </form>
        <p className="hint">Every button below builds a transaction for <b>the connected wallet</b> to sign. The Metaplex Core program — not this app — decides whether that wallet is allowed. Each action lists which wallet is expected to sign.</p>
        {err && <div className="result err">{err}</div>}
        {state && (
          <table className="kv"><tbody>
            <tr><th>Asset</th><td>{state.asset.name} <Address value={state.asset.address} /></td></tr>
            <tr><th>Owner</th><td><Address value={state.asset.owner} /></td></tr>
            <tr><th>Update authority</th><td><span className="pill">{state.asset.updateAuthority.type}</span>{state.asset.updateAuthority.address && <Address value={state.asset.updateAuthority.address} />}</td></tr>
            <tr><th>Frozen</th><td>{state.asset.frozen ? "yes" : "no"}</td></tr>
            <tr><th>Asset PDA wallet</th><td><Address value={state.assetSigner} /></td></tr>
            <tr><th>Plugins</th><td>{state.asset.plugins.length ? state.asset.plugins.map((p) => (
              <div key={p.key}><span className="pill">{p.name}</span>authority: {p.authority.type}{p.authority.resolved ? ` (${short(p.authority.resolved)})` : ""} <small className="hint">{JSON.stringify(p.data)}</small></div>
            )) : "none"}</td></tr>
          </tbody></table>
        )}
      </div>
      {PANELS.map((p) => <PanelCard key={p.title} panel={p} asset={asset.trim()} onDone={() => void load()} />)}
    </section>
  );
}

function PanelCard({ panel, asset, onDone }: { panel: Panel; asset: string; onDone: () => void }) {
  const [view, setView] = useState<TxView | null>(null);
  return (
    <div className="card">
      <h2>{panel.title}</h2>
      <p className="hint">{panel.blurb}</p>
      {panel.ops.map((op) => <OpRow key={op.label} op={op} asset={asset} onResult={(v, ok) => { setView(v); if (ok) onDone(); }} />)}
      <ResultBox view={view} />
    </div>
  );
}

function OpRow({ op, asset, onResult }: { op: Op; asset: string; onResult: (v: TxView, ok: boolean) => void }) {
  const run = useRunTx();
  const { toast, confirm } = useUi();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: Body = {};
    fd.forEach((v, k) => { if (String(v).trim() !== "") body[k] = String(v).trim(); });
    if (!op.noAsset) {
      if (!asset) return toast("Enter the target asset address above first", "err");
      body.asset = asset;
    }
    if ("frozen" in body) body.frozen = body.frozen === "true";
    if (op.danger) {
      const yes = await confirm({ title: "Burn this NFT?", message: `${asset}\n\nThis permanently destroys the asset and cannot be undone.`, confirmText: "Yes, burn it" });
      if (!yes) return;
      body.confirm = true;
    }
    const out = await run(op.label, async (wallet) => {
      const b: Body = { ...body, wallet };
      if (op.special === "execute") {
        const sol = Number(b.sol);
        if (!(sol > 0)) throw new Error("Enter a SOL amount greater than 0");
        b.lamports = Math.round(sol * 1e9);
        delete b.sol;
      }
      if (op.special === "createPermanent") {
        b.uri = await resolveMetadataUri({ name: String(b.name ?? ""), image: b.image as string | undefined, uri: b.uri as string | undefined });
        delete b.image;
      }
      return api.build(op.path, b);
    });
    onResult(out.view, out.ok);
  }

  return (
    <form className="op" onSubmit={submit}>
      <div><button className={op.danger ? "danger" : "primary"} type="submit">{op.label}</button></div>
      <div>
        <div className="fields">
          {(op.fields ?? []).map((k) => FIELDS[k].select
            ? <select key={k} name={k}>{FIELDS[k].select!.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            : <input key={k} name={k} placeholder={FIELDS[k].ph} />)}
        </div>
        <div className="who">Signer: {op.who}</div>
      </div>
    </form>
  );
}
