import { toCoreError } from "./errors";
import { createReadUmi } from "./context";
import { parsePublicKey } from "./validation";

/** Devnet SOL balance for a public key (lamports and SOL). */
export async function getWalletBalance(address: string): Promise<{
  address: string;
  lamports: string;
  sol: number;
}> {
  try {
    const key = parsePublicKey(address, "address");
    const balance = await createReadUmi().rpc.getBalance(key);
    const lamports = balance.basisPoints;
    return {
      address: key,
      lamports: lamports.toString(),
      sol: Number(lamports) / 1_000_000_000,
    };
  } catch (error) {
    throw toCoreError(error);
  }
}
