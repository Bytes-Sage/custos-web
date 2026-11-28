# Custos — web dashboard (custos-web)

Frontend for Custos, the trust layer for AI agent payments on QDay Aevum testnet. Hackathon: DoraHacks Aevum Builder Challenge #1, deadline **Dec 11, 2026, 08:00 UTC** (aim to submit Dec 10).

The backend lives in `../custos-backend` (read only from here). Its `docs/` folder is private: never copy or commit anything from it.

## Source of truth
`Custos-Design-Full/custos-design/README.md` and `screens/*.dc.html`. The design decides how everything looks and behaves; the backend and the chain decide every value. No hard-coded numbers, names, addresses, scores or times.

## Separation rules
- This is a standalone repo. Never import code from `../custos-backend`.
- It depends on the backend only through:
  1. Copies of `contracts/deployments/aevum.json`, `aevum.demo.json` (into `lib/deployments/`), `shared/src/abi.ts` and the error text in `shared/src/errors.ts`. `scripts/sync-backend.mjs` re-copies them (the vault address changes on every `seed.sh`).
  2. The agent service at `NEXT_PUBLIC_AGENT_API` (default `http://localhost:4000`):
     - GET `/health`, `/vault`, `/mandate`, `/sellers`, `/sellers/:address/score`, `/tasks`, `/tasks/:id`, `/activity`, `/escrows`
     - SSE `/events`
     - POST `/tasks`, `/attack`, `/keeper/run` (bearer token, server-side only)

## Stack
Next.js (App Router) + TypeScript + Tailwind (design preset) + wagmi + viem. pnpm, Node 24. Deploys to Vercel.

## Network
Chain 44005, RPC https://rpc-test.qday.info, explorer https://explorer-test.qday.info, tUSD8 `0x456569838f1d43009A91ebA4263147Afd7233483` (6 decimals — always display with 2 decimals).

## Routes
`/` landing · `/app` vault · `/app/run` run agent · `/app/activity` activity + drawer · `/app/sellers` · `/app/escrows` · `/app/settings` · `/app/rules` rules wizard.

## Safety rules
- Never send a real Aevum transaction without asking first (includes POST `/tasks`, `/attack`, `/keeper/run` on the live agent, and wallet actions).
- `AGENT_API_TOKEN` is server-only. Never in the browser or a `NEXT_PUBLIC_*` variable.
- The post-quantum key never enters the browser.
- Never print or commit private keys. Commit `.env.example`, never `.env`.
- Push and deploy only when asked.

## Design rules
- No purple, violet, lavender, magenta or indigo.
- Amounts: `12.50 tUSD8`, Geist Mono. Addresses: `0x4565…3483`, copy button copies the full address.
- Three themes through `<html data-theme>`: `obsidian` (default), `ivory`, `lattice`.
- Keep the design's `aria-label`s. Don't hide scrollbars on long tables or drawers. Respect `prefers-reduced-motion`.
