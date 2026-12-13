import { useEffect, useState } from "react";
import { loadImageUrl } from "../services/metadata";
import type { AssetDto } from "../types";
import { Address } from "./Address";

export function useImage(uri: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let live = true; loadImageUrl(uri).then((u) => live && setUrl(u)); return () => { live = false; }; }, [uri]);
  return url;
}

export function Thumb({ uri }: { uri: string }) {
  const url = useImage(uri);
  return <div className="img" style={url ? { backgroundImage: `url("${url.replace(/"/g, "%22")}")` } : undefined}>{url ? "" : "no image"}</div>;
}

export interface CardAction { label: string; run: (a: AssetDto) => void }

export function NftCard({ asset, actions = [] }: { asset: AssetDto; actions?: CardAction[] }) {
  return (
    <div className="nft">
      <Thumb uri={asset.uri} />
      <div className="body">
        <div className="name" title={asset.name}>{asset.name}</div>
        <Address value={asset.address} />
        {asset.frozen && <div><span className="pill warn">frozen</span></div>}
        {actions.length > 0 && (
          <div className="actions">{actions.map((a) => <button key={a.label} onClick={() => a.run(asset)}>{a.label}</button>)}</div>
        )}
      </div>
    </div>
  );
}
