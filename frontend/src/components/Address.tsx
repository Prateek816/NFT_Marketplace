import { useUi } from "./UiProvider";

export const short = (k: string) => (k.length > 12 ? `${k.slice(0, 5)}…${k.slice(-5)}` : k);

/** Monospace address; click to copy. */
export function Address({ value }: { value: string }) {
  const { toast } = useUi();
  return (
    <span className="addr" title="Click to copy" onClick={() => { void navigator.clipboard?.writeText(value); toast("Address copied", "ok", 1500); }}>
      {value}
    </span>
  );
}
