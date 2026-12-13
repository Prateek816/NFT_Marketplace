import { useState } from "react";
import { ConnectGate } from "./components/ConnectGate";
import { Layout, type View } from "./components/Layout";
import { OwnedProvider } from "./hooks/useOwned";
import { AssetsPage } from "./pages/AssetsPage";
import { CollectionsPage } from "./pages/CollectionsPage";
import { PluginsPage } from "./pages/PluginsPage";
import { useWallet } from "./wallet/WalletProvider";

export default function App() {
  const { publicKey } = useWallet();
  const [view, setView] = useState<View>("assets");
  return (
    <OwnedProvider>
      <Layout view={view} onView={setView}>
        {!publicKey ? <ConnectGate /> : view === "assets" ? <AssetsPage /> : view === "collections" ? <CollectionsPage /> : <PluginsPage />}
      </Layout>
    </OwnedProvider>
  );
}
