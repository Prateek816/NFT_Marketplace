
import {
  create,
  mplCore,
} from "@metaplex-foundation/mpl-core";

import {
  createGenericFile,
  createSignerFromKeypair,
  keypairIdentity,
} from "@metaplex-foundation/umi";

import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";

import { irysUploader } from "@metaplex-foundation/umi-uploader-irys";

import { base58 } from "@metaplex-foundation/umi/serializers";

import { readFile } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import { homedir } from "node:os";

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

const IMAGE_PATH = resolve(
  process.env.NFT_IMAGE_PATH ??
    "./assets/cyber-warrior.png"
);

const NFT_NAME =
  process.env.NFT_NAME ?? "Cyber Warrior #001";

const NFT_DESCRIPTION =
  process.env.NFT_DESCRIPTION ??
  "A futuristic Cyber Warrior NFT created using Metaplex Core.";

const NFT_EXTERNAL_URL = process.env.NFT_EXTERNAL_URL;

// ------------------------------------------
// Helper: Detect image MIME type
// ------------------------------------------

function getImageMimeType(filePath: string): string {
  const extension = extname(filePath).toLowerCase();

  const mimeTypes: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
  };

  const mimeType = mimeTypes[extension];

  if (!mimeType) {
    throw new Error(`Unsupported image format: ${extension}`);
  }

  return mimeType;
}

// ------------------------------------------
// Step 1: Initialize Umi
// ------------------------------------------

async function initializeUmi() {
  console.log("Initializing Umi...");

  const umi = createUmi(RPC_URL, "finalized")
    .use(mplCore())
    .use(
      irysUploader({
        address: "https://devnet.irys.xyz",
      })
    );

  // Read Solana CLI keypair.
  const walletFile = await readFile(KEYPAIR_PATH, "utf-8");

  const secretKey: unknown = JSON.parse(walletFile);

  if (
    !Array.isArray(secretKey) ||
    !secretKey.every(
      (byte) =>
        Number.isInteger(byte) &&
        byte >= 0 &&
        byte <= 255
    )
  ) {
    throw new Error("Invalid Solana keypair JSON file.");
  }

  // Convert secret key into Umi keypair.
  const keypair = umi.eddsa.createKeypairFromSecretKey(
    new Uint8Array(secretKey)
  );

  // Set wallet identity.
  umi.use(keypairIdentity(keypair));

  console.log("Umi initialized successfully!");
  console.log("Wallet:", umi.identity.publicKey);

  return umi;
}

// ------------------------------------------
// Step 2: Upload NFT Image
// ------------------------------------------

async function uploadImage(
  umi: ReturnType<typeof createUmi>
) {
  console.log("\nUploading NFT image...");

  const imageBuffer = await readFile(IMAGE_PATH);

  const imageName = basename(IMAGE_PATH);
  const mimeType = getImageMimeType(IMAGE_PATH);

  const umiImage = createGenericFile(
    new Uint8Array(imageBuffer),
    imageName,
    {
      tags: [
        {
          name: "Content-Type",
          value: mimeType,
        },
      ],
    }
  );

  const imageUris = await umi.uploader.upload([
    umiImage,
  ]);

  const imageUri = imageUris[0];

  if (!imageUri) {
    throw new Error("Image upload failed.");
  }

  console.log("Image uploaded successfully!");
  console.log("Image URI:", imageUri);

  return {
    imageUri,
    mimeType,
  };
}

// ------------------------------------------
// Step 3: Create and Upload Metadata
// ------------------------------------------

async function uploadMetadata(
  umi: ReturnType<typeof createUmi>,
  imageUri: string,
  mimeType: string
) {
  console.log("\nCreating NFT metadata...");

  const metadata = {
    name: NFT_NAME,
    description: NFT_DESCRIPTION,
    image: imageUri,

    ...(NFT_EXTERNAL_URL
      ? { external_url: NFT_EXTERNAL_URL }
      : {}),

    attributes: [
      {
        trait_type: "Class",
        value: "Warrior",
      },
      {
        trait_type: "Rarity",
        value: "Legendary",
      },
      {
        trait_type: "Level",
        value: 1,
      },
      {
        trait_type: "Collection",
        value: "Cyber Warriors",
      },
    ],

    properties: {
      files: [
        {
          uri: imageUri,
          type: mimeType,
        },
      ],
      category: "image",
    },
  };

  const metadataUri = await umi.uploader.uploadJson(
    metadata
  );

  if (!metadataUri) {
    throw new Error("Metadata upload failed.");
  }

  console.log("Metadata uploaded successfully!");
  console.log("Metadata URI:", metadataUri);

  return metadataUri;
}

// ------------------------------------------
// Step 4: Create Metaplex Core Asset
// ------------------------------------------

async function createAsset(
  umi: ReturnType<typeof createUmi>,
  metadataUri: string
) {
  console.log("\nCreating Metaplex Core Asset...");

  // Get the existing wallet keypair.
  const walletFile = await readFile(KEYPAIR_PATH, "utf-8");
  const secretKey = JSON.parse(walletFile);

  const keypair = umi.eddsa.createKeypairFromSecretKey(
    new Uint8Array(secretKey)
  );

  // Convert existing keypair into a Umi signer.
  const assetSigner = createSignerFromKeypair(
    umi,
    keypair
  );

  console.log("Asset Signer:", assetSigner.publicKey);

  // Create NFT using existing wallet as asset signer.
  const tx = await create(umi, {
    asset: assetSigner,
    name: NFT_NAME,
    uri: metadataUri,
    owner: assetSigner.publicKey,
    updateAuthority: assetSigner,
  }).sendAndConfirm(umi);

  const signature = base58.deserialize(
    tx.signature
  )[0];

  console.log("\nNFT created successfully!");
  console.log("Asset Address:", assetSigner.publicKey);
  console.log("Transaction Signature:", signature);

  console.log(
    "Explorer:",
    `https://explorer.solana.com/tx/${signature}?cluster=devnet`
  );

  return {
    assetAddress: assetSigner.publicKey,
    signature,
    metadataUri,
  };
}

// ------------------------------------------
// Main Function
// ------------------------------------------

async function main() {
  try {
    console.log("================================");
    console.log("       COREFORGE NFT MINT       ");
    console.log("================================");

    // Initialize Umi and wallet.
    const umi = await initializeUmi();

    // Upload image.
    const { imageUri, mimeType } =
      await uploadImage(umi);

    // Upload metadata.
    const metadataUri = await uploadMetadata(
      umi,
      imageUri,
      mimeType
    );

    // Create Metaplex Core NFT.
    const result = await createAsset(
      umi,
      metadataUri
    );

    console.log("\n================================");
    console.log("       MINTING COMPLETE         ");
    console.log("================================");

    console.log(JSON.stringify(result, null, 2));

  } catch (error) {
    console.error("\nNFT creation failed:");

    if (error instanceof Error) {
      console.error(error);
    } else {
      console.error(error);
    }

    process.exitCode = 1;
  }
}

main();
