import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastType = "info" | "ok" | "err";
interface Toast { id: number; text: string; type: ToastType }
interface ConfirmOpts { title: string; message: string; confirmText?: string }

interface UiCtx {
  toast: (text: string, type?: ToastType, ms?: number) => void;
  setBusy: (text: string | null) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
}
const Ctx = createContext<UiCtx | null>(null);
export const useUi = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useUi must be used inside <UiProvider>");
  return c;
};

/** Toasts, the "waiting for wallet" overlay and the confirmation dialog. */
export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const seq = useRef(0);

  const toast = useCallback((text: string, type: ToastType = "info", ms = 6000) => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ms);
  }, []);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDlg({ ...o, resolve })), []);
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null); };

  return (
    <Ctx.Provider value={{ toast, setBusy, confirm }}>
      {children}
      {busy && <div className="busy"><div className="spinner" /><div id="busyText">{busy}</div></div>}
      <div className="toasts">{toasts.map((t) => <div key={t.id} className={"toast " + t.type}>{t.text}</div>)}</div>
      {dlg && (
        <div className="busy" role="dialog" aria-modal="true">
          <div className="modal">
            <h3>{dlg.title}</h3>
            <p style={{ whiteSpace: "pre-line" }}>{dlg.message}</p>
            <div className="dlg-actions">
              <button className="ghost" onClick={() => close(false)}>Cancel</button>
              <button className="danger" id="confirmOk" onClick={() => close(true)}>{dlg.confirmText ?? "Confirm"}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
