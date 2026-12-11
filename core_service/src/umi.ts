
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import {
  keypairIdentity,
  type KeypairSigner,
} from '@metaplex-foundation/umi';
import { mplCore } from '@metaplex-foundation/mpl-core';

// Connect to Solana Devnet
const umi = createUmi('https://api.devnet.solana.com')
  .use(mplCore());

// Configure the signing wallet.
// This example uses a server-side keypair.
const secretKey = process.env.SOLANA_SECRET_KEY;

if (!secretKey) {
  throw new Error('SOLANA_SECRET_KEY is not configured');
}

const secretKeyBytes = new Uint8Array(
  JSON.parse(secretKey)
);

const keypair = umi.eddsa.createKeypairFromSecretKey(
  secretKeyBytes
);

umi.use(keypairIdentity(keypair));

export { umi };
