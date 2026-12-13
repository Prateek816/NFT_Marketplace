import { useState, type FormEvent } from "react";
import { api } from "../services/api";
import { resolveMetadataUri } from "../services/metadata";
import { useOwned } from "../hooks/useOwned";
import { useRunTx } from "../hooks/useRunTx";
import { AssetDetail } from "../components/AssetDetail";
import { NftCard } from "../components/NftCard";
import { ResultBox } from "../components/ResultBox";
import { useUi } from "../components/UiProvider";
import type { AssetDto, TxView } from "../types";

const f = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export function AssetsPage() {
  const run = useRunTx();
  const { toast, confirm } = useUi();
  const { assets, collections, loading, error, refresh } = useOwned();

  const [createRes, setCreateRes] = useState<TxView | null>(null);
  const [updateRes, setUpdateRes] = useState<TxView | null>(null);
  const [transferRes, setTransferRes] = useState<TxView | null>(null);
  const [burnRes, setBurnRes] = useState<TxView | null>(null);
  const [detail, setDetail] = useState<AssetDto | null>(null);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [fetchAddr, setFetchAddr] = useState("");
  const [upd, setUpd] = useState("");
  const [xfer, setXfer] = useState("");
  const [burn, setBurn] = useState("");

  async function inspect(address: string) {
    setDetailErr(null);
    try { setDetail(await api.asset(address)); } catch (e) { setDetail(null); setDetailErr((e as Error).message); }
  }

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, fd = new FormData(form);
    const name = f(fd, "name");
    const out = await run("Create asset", async (wallet) => {
      const uri = await resolveMetadataUri({ name, description: f(fd, "description"), image: f(fd, "image"), uri: f(fd, "uri") });
      return api.build("/api/assets/create", { wallet, name, uri, collection: f(fd, "collection") || undefined });
    });
    setCreateRes(out.view);
    if (out.ok) { form.reset(); void refresh(); }
  }

  async function onUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = f(fd, "name"), uri = f(fd, "uri");
    if (!name && !uri) return toast("Enter a new name and/or URI", "err");
    const out = await run("Update asset", "/api/assets/update", { asset: upd, name: name || undefined, uri: uri || undefined });
    setUpdateRes(out.view);
    if (out.ok) void refresh();
  }

  async function onTransfer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const out = await run("Transfer asset", "/api/assets/transfer", { asset: xfer, newOwner: f(fd, "newOwner") });
    setTransferRes(out.view);
    if (out.ok) void refresh();
  }

  async function onBurn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    let label = burn;
    try { label = `${(await api.asset(burn)).name} (${burn})`; } catch (err) { return toast((err as Error).message, "err"); }
    const yes = await confirm({ title: "Burn this NFT?", message: `${label}\n\nThis permanently destroys the asset and cannot be undone.`, confirmText: "Yes, burn it" });
    if (!yes) return;
    const out = await run("Burn asset", "/api/assets/burn", { asset: burn, confirm: true });
    setBurnRes(out.view);
    if (out.ok) { setBurn(""); void refresh(); }
  }

  const jump = (set: (v: string) => void, id: string) => (a: AssetDto) => {
    set(a.address);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <section>
      <h1 className="view-title">Assets</h1>

      <div className="card">
        <h2>Create asset</h2>
        <form id="createAssetForm" className="grid2" onSubmit={onCreate}>
          <label>Name<input name="name" required maxLength={100} placeholder="Cyber Warrior #001" /></label>
          <label>Collection (optional)
            <select name="collection" defaultValue="">
              <option value="">— none —</option>
              {collections.map((c) => <option key={c.address} value={c.address}>{c.name} ({c.address.slice(0, 6)}…)</option>)}
            </select>
          </label>
          <label className="span2">Description<textarea name="description" rows={2} maxLength={1000} /></label>
          <label>Image URL<input name="image" type="url" placeholder="https://…/image.png" /></label>
          <label>Metadata URI (optional)<input name="uri" placeholder="https://…/metadata.json" /></label>
          <p className="hint span2">If Metadata URI is empty, a metadata JSON is generated from the fields above and hosted by <i>this local server</i> (development only — not visible to other wallets or explorers). If you provide a URI, description and image are ignored.</p>
          <div className="span2"><button className="primary" type="submit">Create NFT</button></div>
          <div className="span2"><ResultBox view={createRes} /></div>
        </form>
      </div>

      <div className="card">
        <div className="row-between"><h2>My assets</h2><button className="ghost" onClick={() => void refresh()}>Refresh</button></div>
        {loading && <p className="hint">Loading…</p>}
        {error && <p className="hint">Could not load assets: {error}</p>}
        {!loading && !error && assets.length === 0 && <p className="hint">No assets owned by this wallet yet.</p>}
        <div className="gallery" id="myAssets">
          {assets.map((a) => (
            <NftCard key={a.address} asset={a} actions={[
              { label: "Inspect", run: (d) => { setFetchAddr(d.address); void inspect(d.address); } },
              { label: "Update", run: jump(setUpd, "updateAssetForm") },
              { label: "Transfer", run: jump(setXfer, "transferAssetForm") },
              { label: "Burn", run: jump(setBurn, "burnAssetForm") },
            ]} />
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Fetch asset by address</h2>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); void inspect(fetchAddr.trim()); }}>
          <input value={fetchAddr} onChange={(e) => setFetchAddr(e.target.value)} placeholder="Asset public key" required />
          <button type="submit">Fetch</button>
        </form>
        {detailErr && <div className="result err">{detailErr}</div>}
        {detail && <AssetDetail asset={detail} />}
      </div>

      <div className="card">
        <h2>Update asset</h2>
        <form id="updateAssetForm" className="grid2" onSubmit={onUpdate}>
          <label className="span2">Asset address<input list="assetList" required value={upd} onChange={(e) => setUpd(e.target.value)} placeholder="Asset public key" /></label>
          <label>New name<input name="name" maxLength={100} /></label>
          <label>New metadata URI<input name="uri" placeholder="https://…" /></label>
          <p className="hint span2">Signed by the asset's <b>update authority</b> (the collection's update authority for collection assets) — not necessarily the owner. Leave a field empty to keep it.</p>
          <div className="span2"><button className="primary" type="submit">Update</button></div>
          <div className="span2"><ResultBox view={updateRes} /></div>
        </form>
      </div>

      <div className="card">
        <h2>Transfer asset</h2>
        <form id="transferAssetForm" className="grid2" onSubmit={onTransfer}>
          <label>Asset address<input list="assetList" required value={xfer} onChange={(e) => setXfer(e.target.value)} /></label>
          <label>Recipient wallet<input name="newOwner" required placeholder="Recipient public key" /></label>
          <p className="hint span2">Signed by the asset <b>owner</b> (or its Transfer Delegate).</p>
          <div className="span2"><button className="primary" type="submit">Transfer</button></div>
          <div className="span2"><ResultBox view={transferRes} /></div>
        </form>
      </div>

      <div className="card danger-card">
        <h2>Burn asset</h2>
        <form id="burnAssetForm" className="inline" onSubmit={onBurn}>
          <input list="assetList" required value={burn} onChange={(e) => setBurn(e.target.value)} placeholder="Asset public key" />
          <button className="danger" type="submit">Burn…</button>
        </form>
        <p className="hint">Permanent. You will be asked to confirm before anything is sent to Phantom.</p>
        <ResultBox view={burnRes} />
      </div>
    </section>
  );
}

