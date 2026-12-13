import { useState, type FormEvent } from "react";
import { api } from "../services/api";
import { resolveMetadataUri } from "../services/metadata";
import { useOwned } from "../hooks/useOwned";
import { useRunTx } from "../hooks/useRunTx";
import { Address } from "../components/Address";
import { NftCard, Thumb } from "../components/NftCard";
import { ResultBox } from "../components/ResultBox";
import { useUi } from "../components/UiProvider";
import type { AssetDto, CollectionDto, TxView } from "../types";

const f = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export function CollectionsPage() {
  const run = useRunTx();
  const { toast } = useUi();
  const { collections, refresh } = useOwned();
  const [createRes, setCreateRes] = useState<TxView | null>(null);
  const [updateRes, setUpdateRes] = useState<TxView | null>(null);
  const [addr, setAddr] = useState("");
  const [updAddr, setUpdAddr] = useState("");
  const [col, setCol] = useState<CollectionDto | null>(null);
  const [colAssets, setColAssets] = useState<AssetDto[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function show(address: string) {
    setErr(null); setCol(null); setColAssets(null);
    try {
      const c = await api.collection(address);
      setCol(c); setUpdAddr(c.address);
      setColAssets(await api.collectionAssets(address));
    } catch (e) { setErr((e as Error).message); }
  }

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, fd = new FormData(form);
    const name = f(fd, "name");
    const out = await run("Create collection", async (wallet) => {
      const uri = await resolveMetadataUri({ name, description: f(fd, "description"), image: f(fd, "image"), uri: f(fd, "uri") });
      return api.build("/api/collections/create", { wallet, name, uri });
    });
    setCreateRes(out.view);
    if (out.ok) { form.reset(); void refresh(); }
  }

  async function onUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = f(fd, "name"), uri = f(fd, "uri");
    if (!name && !uri) return toast("Enter a new name and/or URI", "err");
    const out = await run("Update collection", "/api/collections/update", { collection: updAddr, name: name || undefined, uri: uri || undefined });
    setUpdateRes(out.view);
    if (out.ok) void refresh();
  }

  return (
    <section>
      <h1 className="view-title">Collections</h1>

      <div className="card">
        <h2>Create collection</h2>
        <form className="grid2" onSubmit={onCreate}>
          <label>Name<input name="name" required maxLength={100} /></label>
          <label>Collection image URL<input name="image" type="url" placeholder="https://…/cover.png" /></label>
          <label className="span2">Description<textarea name="description" rows={2} maxLength={1000} /></label>
          <label className="span2">Metadata URI (optional)<input name="uri" placeholder="https://…/collection.json" /></label>
          <p className="hint span2">Empty URI = metadata is generated and hosted locally (development only).</p>
          <div className="span2"><button className="primary" type="submit">Create collection</button></div>
          <div className="span2"><ResultBox view={createRes} /></div>
        </form>
      </div>

      <div className="card">
        <div className="row-between"><h2>My collections</h2><button className="ghost" onClick={() => void refresh()}>Refresh</button></div>
        <div className="list">
          {collections.length === 0 && <p className="hint">No collections yet.</p>}
          {collections.map((c) => (
            <div className="item" key={c.address}>
              <span><b>{c.name}</b> <Address value={c.address} /></span>
              <button onClick={() => { setAddr(c.address); void show(c.address); }}>Open</button>
            </div>
          ))}
        </div>
        <p className="hint">Collections whose update authority is your wallet.</p>
      </div>

      <div className="card">
        <h2>Fetch collection</h2>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); void show(addr.trim()); }}>
          <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Collection public key" required />
          <button type="submit">Fetch</button>
        </form>
        {err && <div className="result err">{err}</div>}
        {col && (
          <div className="detail">
            <div className="nft"><Thumb uri={col.uri} /></div>
            <table className="kv"><tbody>
              <tr><th>Address</th><td><Address value={col.address} /> <a href={col.explorerUrl} target="_blank" rel="noopener noreferrer">Explorer ↗</a></td></tr>
              <tr><th>Name</th><td>{col.name}</td></tr>
              <tr><th>Metadata URI</th><td>{col.uri}</td></tr>
              <tr><th>Update authority</th><td><Address value={col.updateAuthority} /></td></tr>
              <tr><th>Assets minted / current</th><td>{col.numMinted} / {col.currentSize}</td></tr>
              <tr><th>Plugins</th><td>{col.plugins.length ? col.plugins.map((p) => <span key={p.key} className="pill">{p.name}</span>) : "none"}</td></tr>
            </tbody></table>
          </div>
        )}
        {colAssets && (
          <>
            <h3>Assets in this collection</h3>
            {colAssets.length === 0 && <p className="hint">No assets in this collection yet.</p>}
            <div className="gallery">{colAssets.map((a) => <NftCard key={a.address} asset={a} />)}</div>
          </>
        )}
      </div>

      <div className="card">
        <h2>Update collection</h2>
        <form className="grid2" onSubmit={onUpdate}>
          <label className="span2">Collection address<input required value={updAddr} onChange={(e) => setUpdAddr(e.target.value)} /></label>
          <label>New name<input name="name" maxLength={100} /></label>
          <label>New metadata URI<input name="uri" /></label>
          <p className="hint span2">Signed by the collection's <b>update authority</b>.</p>
          <div className="span2"><button className="primary" type="submit">Update collection</button></div>
          <div className="span2"><ResultBox view={updateRes} /></div>
        </form>
      </div>
    </section>
  );
}
