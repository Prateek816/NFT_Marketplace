import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../services/api";
import { useWallet } from "../wallet/WalletProvider";
import type { AssetDto, CollectionDto } from "../types";

interface OwnedCtx {
  assets: AssetDto[];
  collections: CollectionDto[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}
const Ctx = createContext<OwnedCtx | null>(null);
export const useOwned = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useOwned must be used inside <OwnedProvider>");
  return c;
};

/** Assets owned by, and collections controlled by, the connected wallet. */
export function OwnedProvider({ children }: { children: ReactNode }) {
  const { publicKey } = useWallet();
  const [assets, setAssets] = useState<AssetDto[]>([]);
  const [collections, setCollections] = useState<CollectionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!publicKey) { setAssets([]); setCollections([]); return; }
    setLoading(true); setError(null);
    const [a, c] = await Promise.allSettled([api.assetsByOwner(publicKey), api.collectionsByAuthority(publicKey)]);
    if (a.status === "fulfilled") setAssets(a.value); else setError(a.reason.message);
    if (c.status === "fulfilled") setCollections(c.value);
    setLoading(false);
  }, [publicKey]);

  useEffect(() => { void refresh(); }, [refresh]);

  return <Ctx.Provider value={{ assets, collections, loading, error, refresh }}>{children}</Ctx.Provider>;
}
