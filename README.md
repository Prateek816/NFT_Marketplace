# CoreForge

Educational Metaplex Core NFT manager on **Solana Devnet**. Phantom signs every transaction; no server holds a private key.

```
coreforge/
├── README.md  .gitignore  .env.example  package.json (npm workspaces)
├── frontend/      React + Vite + TypeScript  (components, pages, hooks, services, wallet, styles)
├── backend/       Express API                 (routes, middleware, config, services, app.ts, server.ts)
├── core-service/  Metaplex Core library       (umi.ts, assets, collections, plugins, metadata, common, tests)
└── docs/architecture.md
```

## Run
```
cp .env.example .env     # optional
npm install              # installs all three workspaces
npm run dev              # builds core-service, then API :3001 + UI http://localhost:5173
```
Production: `npm run build && npm start` (Express serves `frontend/dist` on :3001).
Other: `npm run typecheck` · `npm test` (core-service offline tests).

## Phantom + Devnet
Phantom → Settings → Developer Settings → Testnet Mode → Solana Devnet. Free SOL: https://faucet.solana.com

See `docs/architecture.md` for the flow, API and authority rules. Your FastAPI backend can call the Express API, or import `@coreforge/core-service` from any Node service.
