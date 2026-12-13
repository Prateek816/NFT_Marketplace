# CoreForge — core_service/src

Wallet-signed Metaplex Core on Solana Devnet. **No private key is used server-side.**

## Run
    npm install express            # one-time (+ npm install -D @types/express for type-checking)
    npx tsx core_service/src/server.ts
    # open http://localhost:3001

Env (optional, `.env`): `PORT`, `SOLANA_RPC_URL`, `PUBLIC_BASE_URL`, `CORS_ORIGIN`.
Type-check: `npx tsc -p core_service/src`

## Layout
- `core/`    reusable, Express-free functions (`build*Tx` return unsigned txs; `sendSignedTransaction` relays signed ones)
- `server/`  thin Express routes (assets, collections, plugins, misc)
- `public/`  plain HTML/CSS/JS dashboard (Phantom)
- `index.ts` public library entry; `server.ts` starts Express
- `assets/`, `plugins/`, `umi.ts` — your original scripts, untouched (server-keypair CLI scripts; they run on import, so they are not re-exported)

## Flow
1. UI → `POST /api/<area>/<action>` → server builds an unsigned transaction (wallet = no-op signer; ephemeral asset/collection keypair pre-signs)
2. Phantom signs → `POST /api/tx/send` → server relays only Core/System/ComputeBudget txs, waits for confirmation
