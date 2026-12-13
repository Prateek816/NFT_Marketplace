/**
 * CoreForge — public entry point.
 *
 * Everything exported here is plain TypeScript with NO dependency on Express.
 * Any service (the Express server in ./server, a worker, a script, or an
 * integration behind the FastAPI backend) can import these functions.
 *
 * Wallet-signed model: every `build*Tx` function returns an unsigned
 * transaction (`PreparedTransaction`) for the wallet to sign. Nothing here
 * holds or needs a private key. Submit the signed result with
 * `sendSignedTransaction`.
 *
 * The original scripts in ./assets, ./plugins and ./umi.ts are untouched and
 * are intentionally NOT re-exported: they execute on import and sign with a
 * server-side keypair.
 */

// Infrastructure
export * from "./core/config";
export * from "./core/errors";
export * from "./core/types";
export * from "./core/context";
export * from "./core/validation";
export * from "./core/serialize";
export * from "./core/transactions";
export * from "./core/metadata";
export * from "./core/wallet";

// Assets
export * from "./core/assets";

// Collections
export * from "./core/collections";

// Plugins
export * from "./core/plugins/autograph";
export * from "./core/plugins/transfer-delegate";
export * from "./core/plugins/freeze-delegate";
export * from "./core/plugins/freeze-execute";
export * from "./core/plugins/burn-delegate";

// Optional HTTP layer (importing this does not start a server)
export { createApp } from "./server/app";
