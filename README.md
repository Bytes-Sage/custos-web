# Custos (web dashboard)

> **Your agent spends. Custos guards.**

The owner's dashboard for **Custos**, the trust layer for AI agent payments on the QDay Aevum testnet. Watch your AI agent pay sellers through escrow, see every attempt it made (including the ones the contract blocked), check seller reputation, sign new post-quantum rules, and **hold to freeze** the vault when something looks wrong.

| | |
|---|---|
| Live demo | **LIVE_URL** <!-- replace with the Vercel URL --> |
| Contracts, agent, sellers, PQ tool | https://github.com/Bytes-Sage/custos-backend |
| Mobile guardian app | https://github.com/Bytes-Sage/custos-mobile |
| Network | QDay Aevum testnet, chain `44005` |

Every number on screen comes from the chain or from the agent service. Nothing is hard-coded. Data that only the agent knows (an attempt blocked before it reached the chain) is labelled **"Reported by agent"**.

## The latch

Custos uses one symbol: **the latch**, an open emerald ring with a pill beside the gap. While the vault is active the ring is open. Hold the freeze button for 1.5 s and the ring closes, the pill slides into the gap and it locks ice-blue. The same latch is the logo, the favicon, the Vault hero and the phone app's freeze button, so the web app and the phone feel like one product.

When the vault is frozen, the whole app shows it: an ice-blue line under the top bar, a closed latch in the sidebar, a banner ("Agent paused. Payments are blocked until you unfreeze.") and a disabled Run button.

## Screens

| Route | What you can do |
|---|---|
| `/` | Landing page. The hero latch plays the freeze story, and you can hold its button to try it yourself |
| `/app` | **Vault.** Live latch, balance, what's left today, the rules at a glance, hold to freeze / unfreeze, your linked phone, live activity, reputation guard |
| `/app/run` | **Run Agent.** Give the agent a task and watch each step live (`payment_required`, `mandate_verified`, …). **Simulate hijack** makes a hijacked agent try to overspend, and the vault blocks it |
| `/app/activity` | Every payment attempt on a timeline rail: paid, in escrow, refunded, blocked. Filters, search, CSV export, and a detail panel showing the rule that stopped it ("OverPerPaymentCap, limit 1.00, tried 500.00") with tx links |
| `/app/sellers` | On-chain seller scores, 8-week payment history, reviews, score over time with the cut-off line |
| `/app/escrows` | Escrows as a table or cards, with live delivery and review countdowns, and the 5-step timeline down to the reputation change ("Score 62 → 70") |
| `/app/rules` | A step-by-step wizard: set limits, sellers and expiry, sign offline with ML-DSA-65, then save on Aevum |
| `/app/settings` | Themes (Obsidian, Ivory, Lattice), network, wallets, contract addresses, **link your phone with a QR code**, withdraw, revoke |

Works on desktop and phones (bottom tabs under 820 px). Respects reduced motion.

## How it fits together

```
 browser ──reads──► Aevum RPC (vault, escrow, reputation: the source of truth)
    │
    ├──reads──► agent service  GET /vault /activity /sellers /escrows · SSE /events
    │
    ├──actions─► /api/agent/[action]  (Next.js server, adds the secret token)  ──► agent POST /tasks /attack /keeper/run
    │
    └──owner wallet (injected, wagmi) ──► freeze · unfreeze · withdraw · revoke · setMandate · setGuardian
```

- **Owner actions are signed by your own wallet.** The agent can't freeze, withdraw or change rules.
- **The agent's token never reaches the browser.** Run and Simulate hijack go through a server route that adds it.
- **The post-quantum private key never enters the browser.** The rules wizard downloads `mandate.json`, you sign it with `custos-pq` on your own machine, then upload the signed file.

## Run it

Needs Node 24 and pnpm.

```bash
pnpm install
cp .env.example .env.local      # then fill in the values below
pnpm dev                         # http://localhost:3000
```

The agent service from `custos-backend` must be running (`pnpm agent`). Set its `CORS_ORIGINS` to this site's address, for example `http://localhost:3000`.

### Whole stack on a local copy of Aevum (no real tokens)

With `custos-backend` next to this folder (built), plus Foundry, Go and `jq`:

```bash
./scripts/dev-fork.sh --redeploy --story     # add --lan to reach it from a phone on the same Wi-Fi
```

It forks Aevum with anvil (chain 31337), deploys the contracts, starts the agent and sellers, and plays a demo story: a good payment, a refund and a blocked bad seller.

## Settings

| Variable | Where | Meaning |
|---|---|---|
| `NEXT_PUBLIC_AGENT_API` | browser | Agent service address |
| `NEXT_PUBLIC_RPC_URL` | browser | Aevum RPC, `https://rpc-test.qday.info` |
| `NEXT_PUBLIC_CHAIN_ID` | browser | `44005` |
| `NEXT_PUBLIC_EXPLORER` | browser | `https://explorer-test.qday.info` |
| `AGENT_API_TOKEN` | server only | The agent's `API_TOKEN` |
| `DEMO_PASSCODE` | server only | Needed to press Run or Simulate hijack on a public deployment |
| `AGENT_API_URL` | server only | Optional: a different agent address for the server route |

The vault and contract addresses come from `lib/deployments/*.json`. After a deploy or `seed.sh` in the backend, re-copy them (and the ABIs) with:

```bash
node scripts/sync-backend.mjs
```

## Stack

Next.js (App Router) · React 19 · TypeScript · wagmi + viem · TanStack Query · plain CSS with design tokens · SVG for the latch and charts. No heavy UI or animation libraries.

| Folder | What |
|---|---|
| `app/` | Routes and the `/api/agent/[action]` server route |
| `components/` | Screens (`vault/`, `activity/`, `sellers/`, `escrows/`, `run/`, `rules/`, `settings/`, `landing/`) and the shell, including `latch.tsx` |
| `lib/` | Data hooks (chain reads, agent API, live stream), ABIs, addresses, formatting, error texts |
| `tokens/`, `styles/` | Theme tokens (3 themes), motion, page styles |
| `scripts/` | `dev-fork.sh` (local stack), `sync-backend.mjs` |

## Known limits

- The agent's live stream can drop some `blocked` events, so the app also re-reads `GET /activity`.
- There's no deposit button: send tUSD8 to the vault address (copy it from the Vault page).
- "Frozen by phone" looks for the latest `FrozenSet` event in the last 9,000 blocks. For an older freeze it just says "Frozen".
