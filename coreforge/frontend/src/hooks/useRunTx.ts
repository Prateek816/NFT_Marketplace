import { useCallback } from "react";
import { ApiError, api, type Body } from "../services/api";
import { signAndSend } from "../services/transactions";
import { useUi } from "../components/UiProvider";
import { useWallet } from "../wallet/WalletProvider";
import { UserRejected } from "../wallet/phantom";
import type { PreparedTransaction, TxView } from "../types";

export interface TxOutcome { ok: boolean; view: TxView; prepared?: PreparedTransaction }

/**
 * One place that runs "build on server -> Phantom signs -> relay -> report".
 * Pass either a path+body (most calls) or a custom async builder.
 */
export function useRunTx() {
  const { publicKey, refreshBalance } = useWallet();
  const { toast, setBusy } = useUi();

  return useCallback(async (
    label: string,
    build: string | ((wallet: string) => Promise<PreparedTransaction>),
    body: Body = {}
  ): Promise<TxOutcome> => {
    if (!publicKey) {
      toast("Connect your wallet first", "err");
      return { ok: false, view: { ok: false, title: "Not connected", lines: ["Connect your wallet first"] } };
    }
    try {
      setBusy(`${label}: preparing…`);
      const prepared = typeof build === "string"
        ? await api.build(build, { ...body, wallet: publicKey })
        : await build(publicKey);
      const head = `${prepared.description}\n${prepared.authorityNote ?? ""}`;
      setBusy(head);
      const sent = await signAndSend(prepared, publicKey, (s) => setBusy(`${head}\n${s}`));
      toast(`${label}: confirmed`, "ok");
      refreshBalance();
      const lines = [`Signature: ${sent.signature}`, ...Object.entries(prepared.addresses ?? {}).map(([k, v]) => `${k}: ${v}`)];
      return { ok: true, prepared, view: { ok: true, title: `✓ ${label} succeeded`, lines, explorerUrl: sent.explorerUrl } };
    } catch (e) {
      const err = e as Error & { details?: { logs?: string[] } };
      const rejected = e instanceof UserRejected;
      toast(`${label}: ${err.message}`, rejected ? "info" : "err", 9000);
      const lines = [err.message];
      if (e instanceof ApiError && e.details?.logs) lines.push("Program logs: " + e.details.logs.slice(-3).join(" | "));
      return { ok: false, view: { ok: false, title: rejected ? "Cancelled" : `✗ ${label} failed`, lines } };
    } finally {
      setBusy(null);
    }
  }, [publicKey, toast, setBusy, refreshBalance]);
}
