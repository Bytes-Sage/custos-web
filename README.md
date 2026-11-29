# Custos — web dashboard

> Your agent spends. Custos guards.

Owner dashboard for Custos on the QDay Aevum testnet: watch the AI agent pay through escrow, see seller reputation, freeze instantly, and save new post-quantum signed spending rules. Contracts, the PQ tool and the agent service live in the `custos-backend` repo.

## Screens

| Route | What it does |
|---|---|
| `/` | Landing page |
| `/app` | Vault: balance, today's budget, live activity, reputation, hold-to-freeze |
| `/app/run` | Give the agent a task and watch each step; simulate a hijack |
| `/app/activity` | Every payment attempt, with details and CSV export |
| `/app/sellers` | On-chain seller scores and review history |
| `/app/escrows` | Escrows with live delivery and review countdowns |
| `/app/rules` | Make, sign (offline, ML-DSA-65) and save spending rules |
| `/app/settings` | Theme, network, wallets, contracts, withdraw, revoke |

## Run it

Needs Node 24 and pnpm.

```bash
pnpm install
cp .env.example .env.local
pnpm dev            # http://localhost:3000
```

The agent service must be running (`pnpm agent` in `custos-backend`) with `CORS_ORIGINS` set to this site's address, for example `CORS_ORIGINS=http://localhost:3000`.

### Whole stack on a local copy of Aevum (no real tokens)

With `custos-backend` next to this folder and built, plus Foundry, Go and `jq`:

```bash
./scripts/dev-fork.sh --story
```

## Settings

| Variable | Where | Meaning |
|---|---|---|
| `NEXT_PUBLIC_AGENT_API` | browser | Agent service address |
| `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_EXPLORER` | browser | Network |
| `AGENT_API_TOKEN` | server only | The agent's `API_TOKEN` |
| `DEMO_PASSCODE` | server only | Needed to press Run or Simulate hijack on a public deployment. Without it, those buttons only work on localhost in development |
| `AGENT_API_URL` | server only | Optional: a different agent address for the server |

After a deploy or `seed.sh` in the backend, run `node scripts/sync-backend.mjs` to re-copy the addresses and ABIs.

## Safety notes

- The agent token stays on the server; the browser calls `/api/agent/*`.
- Owner actions (freeze, unfreeze, withdraw, revoke, save rules) are signed by your own wallet. The agent cannot call them.
- The post-quantum private key never enters the browser.

## Known limits

- The agent's live stream drops some `blocked` events, so the app also re-reads `GET /activity`.
- There is no deposit button: send tUSD8 to the vault address.
