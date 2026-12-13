
import {
  createUmi,
} from "@metaplex-foundation/umi-bundle-defaults";

import {
  mplCore,
  update,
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

// Replace with your actual Metaplex Core Asset address.
const ASSET_ADDRESS = "AssetAddressHere...";

// Updated NFT metadata.
const UPDATED_NAME = "Updated Cyber Warrior #001";

const UPDATED_URI =
  "https://updated-example.com/metadata.json";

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

  // Create Umi keypair.
  const keypair = umi.eddsa.createKeypairFromSecretKey(
    new Uint8Array(secretKey)
  );

  // Set wallet as transaction signer and identity.
  umi.use(keypairIdentity(keypair));

  console.log("Umi initialized successfully!");
  console.log("Wallet:", umi.identity.publicKey);

  return umi;
}

// ------------------------------------------
// Update Metaplex Core Asset
// ------------------------------------------

async function updateAsset() {
  try {
    console.log("================================");
    console.log("       UPDATE CORE NFT          ");
    console.log("================================");

    const umi = await initializeUmi();

    const assetAddress = publicKey(ASSET_ADDRESS);

    console.log("\nUpdating NFT...");
    console.log("Asset:", assetAddress);
    console.log("New Name:", UPDATED_NAME);
    console.log("New URI:", UPDATED_URI);

    const result = await update(umi, {
      asset: assetAddress,
      name: UPDATED_NAME,
      uri: UPDATED_URI,
    }).sendAndConfirm(umi);

    console.log("\nNFT updated successfully!");

    console.log(
      "Transaction Signature:",
      Buffer.from(result.signature).toString("base64")
    );

    console.log(
      "Explorer:",
      `https://explorer.solana.com/address/${assetAddress}?cluster=devnet`
    );

  } catch (error) {
    console.error("\nNFT update failed:");

    if (error instanceof Error) {
      console.error(error);
    } else {
      console.error(error);
    }

    process.exitCode = 1;
  }
}

// ------------------------------------------
// Execute
// ------------------------------------------

updateAsset();
