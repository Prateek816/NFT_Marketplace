import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  createNoopSigner,
  signerIdentity,
  type PublicKey,
  type Signer,
  type Umi,
} from "@metaplex-foundation/umi";
import { mplCore } from "@metaplex-foundation/mpl-core";
import { getRpcUrl } from "./common/config";

/**
 * Read-only Umi instance (no identity, nothing can be signed with it).
 * Used for fetching accounts and for relaying already-signed transactions.
 */
export function createReadUmi(rpcUrl: string = getRpcUrl()): Umi {
  return createUmi(rpcUrl, "confirmed").use(mplCore());
}

/**
 * Umi instance whose identity AND fee payer is the connected wallet — but
 * represented by a *no-op signer*. It carries only the wallet's public key,
 * so it can build transactions yet can never sign one. The real signature is
 * added later by Phantom in the browser. No private key exists server-side.
 */
export function createWalletUmi(
  wallet: PublicKey,
  rpcUrl: string = getRpcUrl()
): { umi: Umi; walletSigner: Signer } {
  const umi = createReadUmi(rpcUrl);
  const walletSigner = createNoopSigner(wallet);
  umi.use(signerIdentity(walletSigner));
  return { umi, walletSigner };
}
