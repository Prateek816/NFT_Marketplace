
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";

import {
  mplCore,
  transfer,
} from "@metaplex-foundation/mpl-core";

import {
  publicKey,
  keypairIdentity,
} from "@metaplex-foundation/umi";

import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";

import "dotenv/config";

// ------------------------------------------
// Configuration
// ------------------------------------------

const RPC_URL =
  process.env.SOLANA_RPC_URL ??
  "https://api.devnet.solana.com";

const KEYPAIR_PATH = resolve(
  process.env.SOLANA_KEYPAIR_PATH ??
    `${homedir()}/.config/solana/id.json`
);

// ------------------------------------------
// Initialize Umi
// ------------------------------------------

async function initializeUmi() {
  console.log("Initializing Umi...");

  const umi = createUmi(RPC_URL, "finalized")
    .use(mplCore());

  // Load existing Solana CLI wallet.
  const walletFile = await readFile(
    KEYPAIR_PATH,
    "utf-8"
  );

  const secretKey = JSON.parse(walletFile);

  const keypair = umi.eddsa.createKeypairFromSecretKey(
    new Uint8Array(secretKey)
  );

  // Set existing wallet as identity.
  umi.use(keypairIdentity(keypair));

  console.log("Wallet:", umi.identity.publicKey);

  return umi;
}

// ------------------------------------------
// Transfer NFT Asset
// ------------------------------------------

async function transferAsset(
  assetAddress: string,
  newOwner: string
) {
  try {
    const umi = await initializeUmi();

    const asset = publicKey(assetAddress);
    const recipient = publicKey(newOwner);

    console.log("\nTransferring NFT...");
    console.log("Asset:", asset);
    console.log("Current Owner:", umi.identity.publicKey);
    console.log("New Owner:", recipient);

    const result = await transfer(umi, {
      asset,
      newOwner: recipient,
    }).sendAndConfirm(umi);

    console.log("\nNFT transferred successfully!");

    console.log(
      "Transaction Signature:",
      Buffer.from(result.signature).toString("base64")
    );

    console.log(
      "Explorer:",
      `https://explorer.solana.com/tx/${Buffer.from(result.signature).toString("base64")}?cluster=devnet`
    );

    return result;

  } catch (error) {
    console.error("\nNFT transfer failed:", error);
    throw error;
  }
}

// ------------------------------------------
// Example Usage
// ------------------------------------------

async function main() {
  const assetAddress = "YourAssetAddressHere";

  const newOwner = "RecipientWalletAddressHere";

  await transferAsset(assetAddress, newOwner);
}

main().catch(console.error);
