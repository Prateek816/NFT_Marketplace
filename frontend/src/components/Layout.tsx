import { useEffect, useState, type ReactNode } from "react";
import { api } from "../services/api";
import { useOwned } from "../hooks/useOwned";
import { useWallet } from "../wallet/WalletProvider";
import { useUi } from "./UiProvider";

export type View = "assets" | "collections" | "plugins";
const NAV: { id: View; label: string }[] = [
  { id: "assets", label: "Assets" },
  { id: "collections", label: "Collections" },
  { id: "plugins", label: "Plugins" },
];

export function Layout({ view, onView, children }: { view: View; onView: (v: View) => void; children: ReactNode }) {
  const { publicKey, balanceSol, connect, disconnect } = useWallet();
  const { assets } = useOwned();
  const { toast } = useUi();
  const [rpc, setRpc] = useState("checking RPC…");

  useEffect(() => {
    api.health()
      .then((h) => { setRpc(h.rpcReachable ? `RPC reachable (${h.cluster})` : "Devnet RPC unreachable"); if (!h.rpcReachable) toast("The server cannot reach the Solana Devnet RPC. Set SOLANA_RPC_URL if needed.", "err", 10000); })
      .catch(() => setRpc("server unreachable"));
  }, [toast]);

  return (
    <>
      <aside className="sidebar">
        <div className="brand">Core<span>Forge</span></div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={"nav-btn" + (view === n.id ? " active" : "")} onClick={() => onView(n.id)}>{n.label}</button>
          ))}
        </nav>
        <div className="sidebar-foot"><span className="badge devnet">Devnet</span><small>{rpc}</small></div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="wallet-info">
            <span className={"dot " + (publicKey ? "on" : "off")} />
            <span id="walletText" title={publicKey ? "Connected wallet public key" : ""}>{publicKey ?? "Wallet not connected"}</span>
            {publicKey && balanceSol !== null && <small>{balanceSol.toFixed(4)} SOL (Devnet)</small>}
          </div>
          {publicKey
            ? <button className="ghost" onClick={() => void disconnect()}>Disconnect</button>
            : <button className="primary" onClick={() => void connect()}>Connect Phantom Wallet</button>}
        </header>
        {children}
        <datalist id="assetList">{assets.map((a) => <option key={a.address} value={a.address}>{a.name}</option>)}</datalist>
      </main>
    </>
  );
}
