import type { TxView } from "../types";

export function ResultBox({ view }: { view: TxView | null }) {
  if (!view) return null;
  return (
    <div className={"result" + (view.ok ? "" : " err")}>
      <b>{view.title}</b>
      {view.lines.map((l, i) => <div key={i}>{l}</div>)}
      {view.explorerUrl && <a href={view.explorerUrl} target="_blank" rel="noopener noreferrer">View on Solana Explorer ↗</a>}
    </div>
  );
}
