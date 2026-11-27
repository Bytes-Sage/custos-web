# Custos — web dashboard (custos-web)

Frontend for Custos, the trust layer for AI agent payments on QDay Aevum testnet. Hackathon: DoraHacks Aevum Builder Challenge #1, deadline **Dec 11, 2026, 08:00 UTC**.

The full project brief and phased plan live in the backend repo: `../custos-backend/CLAUDE.md` and `../custos-backend/docs/build-plan.md` (Phase 6 = this repo).

## Separation rules
- This is a standalone repo. Never import code from `../custos-backend`.
- It depends on the backend only through:
  1. `lib/deployments/aevum.json` + ABIs, copied from `custos-backend/contracts/` after each deploy.
  2. The agent service HTTP API (`POST /tasks`, `GET /activity`, `GET /vault`) and SSE `/events`, at `NEXT_PUBLIC_AGENT_API`.

## Stack
Next.js (App Router) + Tailwind + wagmi + viem, deployed on Vercel. pnpm.

## Network
Chain 44005, RPC https://rpc-test.qday.info, explorer https://explorer-test.qday.info, tUSD8 `0x456569838f1d43009A91ebA4263147Afd7233483` (6 decimals — always display with 2 decimals).

## Pages
`/` landing · `/setup` create + fund vault, submit setMandate · `/vault` balance, cap bar, PQ badge, freeze · `/activity` live SSE feed · `/sellers` ERC-8004 scores · `/run` demo control.
