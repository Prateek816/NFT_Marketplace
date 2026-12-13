import type { AssetDto } from "../types";
import { Address, short } from "./Address";
import { Thumb } from "./NftCard";

/** Owner and update authority are shown separately — they are not always the same wallet. */
export function AssetDetail({ asset }: { asset: AssetDto }) {
  const rows: [string, React.ReactNode][] = [
    ["Address", <><Address value={asset.address} /> <a href={asset.explorerUrl} target="_blank" rel="noopener noreferrer">Explorer ↗</a></>],
    ["Name", asset.name],
    ["Metadata URI", asset.uri],
    ["Owner", <Address value={asset.owner} />],
    ["Update authority", <><span className="pill">{asset.updateAuthority.type}</span>{asset.updateAuthority.address && <Address value={asset.updateAuthority.address} />}</>],
    ["Collection", asset.collection
      ? <>{asset.collection.name} <Address value={asset.collection.address} />{asset.collection.updateAuthority && <div className="hint">Collection update authority: {asset.collection.updateAuthority}</div>}</>
      : "none"],
    ["Frozen", asset.frozen ? "yes" : "no"],
    ["Plugins", asset.plugins.length
      ? asset.plugins.map((p) => (
          <div key={p.key}><span className="pill">{p.name}</span>authority: {p.authority.type}{p.authority.resolved ? ` → ${short(p.authority.resolved)}` : ""} <small className="hint">{JSON.stringify(p.data)}</small></div>
        ))
      : "none"],
  ];
  return (
    <div className="detail">
      <div className="nft"><Thumb uri={asset.uri} /></div>
      <table className="kv"><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
    </div>
  );
}
