/**
 * @coreforge/core-service — Metaplex Core library.
 *
 * Plain TypeScript, no HTTP framework. Import it from the Express backend,
 * a worker, a script, or any other service.
 *
 * Wallet-signed model: every `build*Tx` function returns an unsigned
 * transaction (`PreparedTransaction`) for the user's wallet to sign. Nothing
 * here holds or needs a private key. Submit the signed result with
 * `sendSignedTransaction`.
 *
 * The original CLI scripts in ../scripts/legacy sign with a server-side
 * keypair and execute on import, so they are intentionally not exported.
 */

// Shared infrastructure
export * from "./common/config";
export * from "./common/errors";
export * from "./common/types";
export * from "./common/validation";
export * from "./common/serialize";
export * from "./umi";
export * from "./transactions";
export * from "./wallet";

// Domains
export * from "./assets/assets";
export * from "./collections/collections";
export * from "./metadata/metadata";
export * from "./plugins/autograph";
export * from "./plugins/transfer-delegate";
export * from "./plugins/freeze-delegate";
export * from "./plugins/freeze-execute";
export * from "./plugins/burn-delegate";
