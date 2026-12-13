import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { UiProvider, useUi } from "./components/UiProvider";
import "./styles/global.css";
import { WalletProvider } from "./wallet/WalletProvider";

function Providers() {
  const { toast } = useUi();
  return (
    <WalletProvider onError={(m) => toast(m, "err")}>
      <App />
    </WalletProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UiProvider>
      <Providers />
    </UiProvider>
  </StrictMode>
);
