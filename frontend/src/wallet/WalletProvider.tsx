import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../services/api";
import { getPhantom } from "./phantom";

interface WalletCtx {
  publicKey: string | null;
  balanceSol: number | null;
  hasPhantom: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  refreshBalance: () => void;
}
const Ctx = createContext<WalletCtx | null>(null);
export const useWallet = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useWallet must be used inside <WalletProvider>");
  return c;
};

export function WalletProvider({ children, onError }: { children: ReactNode; onError: (m: string) => void }) {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [balanceSol, setBalance] = useState<number | null>(null);

  const refreshBalance = useCallback(() => {
    if (!publicKey) return setBalance(null);
    api.balance(publicKey).then((b) => setBalance(b.sol)).catch(() => setBalance(null));
  }, [publicKey]);
  useEffect(refreshBalance, [refreshBalance]);

  const attach = useCallback(async (silent: boolean) => {
    const p = getPhantom();
    if (!p) throw new Error("Phantom wallet not found. Install it from https://phantom.app");
    const res = await p.connect(silent ? { onlyIfTrusted: true } : undefined);
    setPublicKey(res.publicKey.toString());
    p.on("disconnect", () => setPublicKey(null));
    p.on("accountChanged", (pk) => setPublicKey(pk ? pk.toString() : null));
  }, []);

  useEffect(() => { if (getPhantom()) attach(true).catch(() => { /* user must click Connect */ }); }, [attach]);

  const value = useMemo<WalletCtx>(() => ({
    publicKey, balanceSol, hasPhantom: !!getPhantom(), refreshBalance,
    connect: async () => {
      try { await attach(false); }
      catch (e) { const err = e as { code?: number; message?: string }; onError(err.code === 4001 ? "Connection request rejected" : err.message ?? "Could not connect"); }
    },
    disconnect: async () => { try { await getPhantom()?.disconnect(); } catch { /* ignore */ } setPublicKey(null); },
  }), [publicKey, balanceSol, attach, onError, refreshBalance]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
