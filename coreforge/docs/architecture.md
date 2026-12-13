# CoreForge architecture

## Packages (npm workspaces)
| Package | Role | Knows about |
|---|---|---|
| `core-service` | Metaplex Core library. Builds **unsigned** transactions, reads accounts, relays signed transactions. No HTTP. | Umi, mpl-core |
| `backend` | Express API. Thin routes → core-service. Dev-only local metadata hosting. Serves the built frontend in production. | core-service |
| `frontend` | React + Vite UI. Phantom connection and signing. | backend HTTP API only |

Dependency direction: `frontend → (HTTP) → backend → core-service → Solana RPC`. The frontend never imports the library; the backend never imports React.

## Wallet-signed transaction flow
1. UI calls `POST /api/<area>/<action>` with `{ wallet, ...params }`.
2. core-service builds the transaction with a **no-op signer** for the wallet (public key only). New asset/collection keypairs are generated, sign once, and are discarded.
3. Backend returns `{ transaction(base64), blockhash, lastValidBlockHeight, signer, description, authorityNote, addresses }`.
4. Phantom signs (`signTransaction`).
5. UI calls `POST /api/tx/send`; backend relays it (only Core / System / ComputeBudget programs allowed) and waits for confirmation; returns `{ signature, explorerUrl }`.

No private key exists server-side. Permissions are enforced by the Metaplex Core program, never by backend checks.

## core-service layout
`umi.ts` (Umi factories) · `transactions.ts` (prepare + relay) · `wallet.ts` · `common/` (config, errors, validation, serialization, types) · `assets/` · `collections/` · `plugins/` (autograph, transfer/freeze/burn delegate, freeze-execute) · `metadata/` (pure JSON builder) · `tests/` (offline smoke test with a fake RPC) · `scripts/legacy/` (original server-keypair CLI scripts, unchanged, not exported).

## API
All responses: `{ ok: true, data }` or `{ ok: false, error: { code, message, details? } }`.

- `GET /api/health` · `GET /api/wallet/:address/balance` · `POST /api/tx/send` · `POST /api/metadata`
- Assets: `GET /api/assets?owner=` · `GET /api/assets/:address` · `POST /api/assets/{create|update|transfer|burn}`
- Collections: `GET /api/collections?updateAuthority=` · `GET /api/collections/:address[/assets]` · `POST /api/collections/{create|update}`
- Plugins: `GET /api/plugins/:asset` · `POST /api/plugins/{autograph/{enable|sign|remove}, transfer-delegate/{add|approve|transfer|revoke}, freeze-delegate/{add|approve|freeze|thaw|revoke}, freeze-execute/{create-permanent|add|set|execute}, burn-delegate/{add|approve|burn|revoke}}`

## Authority cheat-sheet
Owner ≠ update authority ≠ plugin authority. Update/collection edits: update authority. Transfer/burn: owner or the matching delegate. Freeze/thaw: freeze delegate (owner by default). FreezeExecute blocks only Core's `Execute` (the asset's PDA wallet), not transfers.

## Status
Tested offline (fake RPC; mock Phantom in a headless browser). Not yet verified on real Devnet.
