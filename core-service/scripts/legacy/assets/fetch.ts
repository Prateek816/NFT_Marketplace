
import {
  fetchAsset,
  fetchCollection,
  mplCore,
} from "@metaplex-foundation/mpl-core";

import { publicKey } from "@metaplex-foundation/umi";

import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";

import "dotenv/config";

// ------------------------------------------
// Configuration
// ------------------------------------------

const RPC_URL =
  process.env.SOLANA_RPC_URL ??
  "https://api.devnet.solana.com";

// ------------------------------------------
// Types
// ------------------------------------------

type FetchParams = {
  assetAddress: string;
  collectionAddress?: string;
};

// ------------------------------------------
// Fetch Function
// ------------------------------------------

async function fetchCoreData(params: FetchParams) {
  try {
    // Initialize Umi
    console.log("Initializing Umi...");

    const umi = createUmi(RPC_URL).use(mplCore());

    // --------------------------------------
    // Fetch Core Asset
    // --------------------------------------

    console.log("\nFetching Core Asset...");

    const assetAddress = publicKey(params.assetAddress);

    const asset = await fetchAsset(umi, assetAddress);

    console.log("\nAsset fetched successfully!");

    console.log("Asset Details:", asset);

    console.log("Name:", asset.name);

    console.log("Owner:", asset.owner);

    console.log("URI:", asset.uri);

    // --------------------------------------
    // Fetch Core Collection (Optional)
    // --------------------------------------

    if (params.collectionAddress) {
      console.log("\nFetching Core Collection...");

      const collectionAddress = publicKey(
        params.collectionAddress
      );

      const collection = await fetchCollection(
        umi,
        collectionAddress
      );

      console.log("\nCollection fetched successfully!");

      console.log("Collection Details:", collection);

      console.log("Name:", collection.name);

      console.log("URI:", collection.uri);
    } else {
      console.log(
        "\nCollection address not provided. Skipping collection fetch."
      );
    }

    return asset;

  } catch (error) {
    console.error("\nError fetching Core data:");

    if (error instanceof Error) {
      console.error(error.message);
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
  const assetAddress = process.env.ASSET_ADDRESS;

  const collectionAddress =
    process.env.COLLECTION_ADDRESS;

  if (!assetAddress) {
    throw new Error(
      "Please provide ASSET_ADDRESS in your .env file."
    );
  }

  await fetchCoreData({
    assetAddress,
    collectionAddress,
  });
}

// Execute
main().catch(() => {
  process.exitCode = 1;
});
