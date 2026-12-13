import { useWallet } from "../wallet/WalletProvider";

export function ConnectGate() {
  const { hasPhantom } = useWallet();
  return (
    <section className="card gate">
      <h1>Connect your wallet</h1>
      <p>CoreForge manages Metaplex Core NFTs on <b>Solana Devnet</b>. Your Phantom wallet signs every transaction — the server never sees or stores a private key.</p>
      <ol>
        <li>Install the <a href="https://phantom.app/download" target="_blank" rel="noopener noreferrer">Phantom extension</a>.</li>
        <li>Phantom → Settings → Developer Settings → turn on <b>Testnet Mode</b> and choose <b>Solana Devnet</b>.</li>
        <li>Get free Devnet SOL from <a href="https://faucet.solana.com" target="_blank" rel="noopener noreferrer">faucet.solana.com</a>.</li>
      </ol>
      {!hasPhantom && <p className="hint">Phantom was not detected in this browser.</p>}
    </section>
  );
}
