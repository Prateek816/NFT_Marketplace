
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";

import {
  mplCore,
  burn,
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

// Replace with your actual Core Asset address.
const ASSET_ADDRESS = "YourAssetAddressHere";

// ------------------------------------------
// Step 1: Initialize Umi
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

  // Convert secret key into Umi keypair.
  const keypair = umi.eddsa.createKeypairFromSecretKey(
    new Uint8Array(secretKey)
  );

  // Set existing wallet as identity.
  umi.use(keypairIdentity(keypair));

  console.log("Umi initialized successfully!");
  console.log("Wallet:", umi.identity.publicKey);

  return umi;
}

// ------------------------------------------
// Step 2: Burn Metaplex Core Asset
// ------------------------------------------

async function burnAsset(assetAddress: string) {
  try {
    const umi = await initializeUmi();

    const asset = publicKey(assetAddress);

    console.log("\nBurning NFT...");
    console.log("Asset Address:", asset);
    console.log("Owner / Signer:", umi.identity.publicKey);

    // Permanently burn the Core Asset.
    const result = await burn(umi, {
      asset,
    }).sendAndConfirm(umi);

    const signature = Buffer.from(
      result.signature
    ).toString("base64");

    console.log("\nNFT burned successfully!");

    console.log("Transaction Signature:", signature);

    console.log(
      "Explorer:",
      `https://explorer.solana.com/tx/${signature}?cluster=devnet`
    );

    return {
      assetAddress: asset,
      signature,
    };

  } catch (error) {
    console.error("\nNFT burning failed:");

    if (error instanceof Error) {
      console.error(error);
    } else {
      console.error(error);
    }

    throw error;
  }
}

// ------------------------------------------
// Main Function
// ------------------------------------------

async function main() {
  console.log("================================");
  console.log("        CORE NFT BURN           ");
  console.log("================================");

  const result = await burnAsset(ASSET_ADDRESS);

  console.log("\n================================");
  console.log("         BURN COMPLETE          ");
  console.log("================================");

  console.log(JSON.stringify(result, null, 2));
}

// Execute
main().catch(() => {
  process.exitCode = 1;
});
