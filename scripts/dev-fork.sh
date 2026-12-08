#!/usr/bin/env bash
# Runs the whole Custos stack on a LOCAL copy of Aevum and leaves it running, so the dashboard
# can be clicked through with real data. No real tokens move.
#
#   scripts/dev-fork.sh            chain + sellers + agent + web (http://localhost:3000)
#   scripts/dev-fork.sh --story    also run the demo story once, so there is activity to look at
#   scripts/dev-fork.sh --no-web   backend only
#   scripts/dev-fork.sh --redeploy deploy the CURRENT contracts (all of them) on the fork instead of
#                                  reusing the Aevum ones. Use after changing a contract.
#   scripts/dev-fork.sh --lan      let the Android emulator / a phone on your Wi-Fi reach the fork
#                                  (anvil listens on 0.0.0.0). Fork only: it holds no real funds.
#
# Needs the sibling custos-backend repo, built (`pnpm build` there), plus anvil, cast, forge, jq, go.
# Like the backend's e2e test it reads that repo's .env (never printed) and writes fork*.json
# files into contracts/deployments. Ctrl+C stops everything.
set -euo pipefail

WEB="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND="${CUSTOS_BACKEND:-$WEB/../custos-backend}"
FORK_PORT="${FORK_PORT:-8546}"
FORK="http://127.0.0.1:$FORK_PORT"
API="http://localhost:5000"
TOKEN="fork-dev-token" # protects only this local agent
STORY=0 RUN_WEB=1 REDEPLOY=0 ANVIL_HOST=127.0.0.1
for a in "$@"; do
  case "$a" in
    --story) STORY=1 ;;
    --no-web) RUN_WEB=0 ;;
    --redeploy) REDEPLOY=1 ;;
    --lan) ANVIL_HOST=0.0.0.0 ;;
    *) echo "unknown option $a" >&2; exit 2 ;;
  esac
done

TMP="$(mktemp -d)"
PIDS=()
cleanup() { for p in "${PIDS[@]}"; do kill -- "-$p" 2>/dev/null || true; done; rm -rf "$TMP"; }
trap cleanup EXIT
trap 'exit 130' INT TERM

for p in "$FORK_PORT" 5000 5001 5002; do
  if (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null; then echo "port $p is already in use" >&2; exit 1; fi
done

cd "$BACKEND"
for f in .env agent/dist/src/main.js seller/dist/main.js; do
  [ -f "$f" ] || { echo "missing $BACKEND/$f (build the backend first: pnpm build)" >&2; exit 1; }
done
set -a; source .env; set +a
UPSTREAM="${RPC_URL:-https://rpc-test.qday.info}"

wait_for() { # url, log file
  for _ in $(seq 1 120); do curl -sf "$1" >/dev/null && return 0; sleep 0.5; done
  echo "$1 did not start. Last lines of its log:" >&2; tail -20 "$2" >&2; exit 1
}

echo "== local copy of Aevum on $FORK"
setsid anvil --fork-url "$UPSTREAM" --chain-id 31337 --host "$ANVIL_HOST" --port "$FORK_PORT" --block-time 2 --silent >"$TMP/anvil.log" 2>&1 & PIDS+=($!)
for _ in $(seq 1 120); do cast block-number --rpc-url "$FORK" >/dev/null 2>&1 && break; sleep 0.5; done
# Everything below signs transactions: refuse to continue unless this really is the local chain.
[ "$(cast chain-id --rpc-url "$FORK")" = "31337" ] || { echo "not the local fork, stopping" >&2; exit 1; }

if [ "$REDEPLOY" = 1 ]; then
  # Fork only: pretend to be the owner and pull the tUSD8 out of the old Aevum demo vault, so the
  # new vault can be funded. No private key is used and nothing happens on the real chain.
  OWNER="$(jq -r .deployer contracts/deployments/aevum.json)"
  TUSD8="$(jq -r .tUSD8 contracts/deployments/aevum.json)"
  OLD_FACTORY="$(jq -r .CustosFactory contracts/deployments/aevum.json)"
  # Calls fail with "Excess blob gas not set" until the fork has mined its own first block.
  first="$(cast block-number --rpc-url "$FORK")"
  until [ "$(cast block-number --rpc-url "$FORK")" -gt "$first" ]; do sleep 0.5; done
  cast rpc --rpc-url "$FORK" anvil_impersonateAccount "$OWNER" >/dev/null
  OLD_VAULTS="$(cast call --rpc-url "$FORK" "$OLD_FACTORY" 'vaultsOf(address)(address[])' "$OWNER")"
  for v in $(echo "$OLD_VAULTS" | tr -d '[],'); do
    bal="$(cast call --rpc-url "$FORK" "$TUSD8" 'balanceOf(address)(uint256)' "$v" | awk '{print $1}')"
    [ "$bal" = "0" ] && continue
    # --legacy: anvil's fork of Aevum rejects EIP-1559 transactions ("Excess blob gas not set").
    cast send --rpc-url "$FORK" --unlocked --from "$OWNER" --legacy "$v" 'withdraw(uint256)' "$bal" >/dev/null
    echo "   recycled $bal from old vault $v (fork only)"
  done
  cast rpc --rpc-url "$FORK" anvil_stopImpersonatingAccount "$OWNER" >/dev/null
  echo "== deploying the current contracts on the fork"
  (cd contracts && DEPLOY_NAME=fork TUSD8="$TUSD8" forge script script/Deploy.s.sol --rpc-url "$FORK" --broadcast -q >"$TMP/deploy.log" 2>&1) || { tail -30 "$TMP/deploy.log" >&2; exit 1; }
else
  cp contracts/deployments/aevum.json contracts/deployments/fork.json
fi

echo "== fresh demo vault on the fork (about a minute)"
(cd contracts && DEPLOY_NAME=fork ./script/seed.sh "$FORK" >"$TMP/seed.log" 2>&1) || { tail -30 "$TMP/seed.log" >&2; exit 1; }
VAULT="$(jq -r .vault contracts/deployments/fork.demo.json)"
AGENT_ID="$(jq -r .agentId contracts/deployments/fork.demo.json)"
TRUST="$(jq -r .pqPublicKeyHash contracts/deployments/fork.mandate.signed.json)"

# Explicit values so nothing from .env or agent/.env can point these services at the real chain.
export DEPLOY_NAME=fork RPC_URL="$FORK" CHAIN_ID=31337 VAULT AGENT_KEYSTORE=""

echo "== sellers on :5001 and :5002"
GOOD_PORT=5001 BAD_PORT=5002 GOOD_PUBLIC_URL= BAD_PUBLIC_URL= setsid node seller/dist/main.js >"$TMP/seller.log" 2>&1 & PIDS+=($!)
wait_for http://localhost:5001/health "$TMP/seller.log"

echo "== agent on $API"
# CORS_ORIGINS must name the web origin: the agent reads its "*" default as a literal origin.
PORT=5000 SELLER_URLS=http://localhost:5001,http://localhost:5002 DEMO_MODE=true KEEPER_INTERVAL_MS=5000 \
  DB_PATH="$TMP/agent.db" BRAIN=scripted TRUSTED_PQ_PUBKEY_HASH="$TRUST" API_TOKEN="$TOKEN" CORS_ORIGINS="${CORS_ORIGINS:-http://localhost:3000}" \
  setsid node agent/dist/src/main.js >"$TMP/agent.log" 2>&1 & PIDS+=($!)
wait_for "$API/health" "$TMP/agent.log"
cd "$WEB"

if [ "$RUN_WEB" = 1 ]; then
  echo "== web on http://localhost:3000"
  rm -rf .next/dev # NEXT_PUBLIC_* values are baked into the dev cache
  NEXT_PUBLIC_DEPLOYMENT="$(jq -c . "$BACKEND/contracts/deployments/fork.json")" \
  NEXT_PUBLIC_AGENT_API="$API" NEXT_PUBLIC_RPC_URL="$FORK" NEXT_PUBLIC_CHAIN_ID=31337 \
    NEXT_PUBLIC_VAULT="$VAULT" NEXT_PUBLIC_AGENT_ID="$AGENT_ID" AGENT_API_TOKEN="$TOKEN" \
    setsid pnpm exec next dev -p 3000 >"$TMP/web.log" 2>&1 & PIDS+=($!)
  wait_for http://localhost:3000/ "$TMP/web.log"
fi

run_task() {
  local id
  id="$(curl -sf -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d "{\"prompt\":\"$1\"}" "$API/tasks" | jq -r .id)"
  until [[ "$(curl -sf "$API/tasks/$id" | jq -r .status)" =~ ^(done|failed)$ ]]; do sleep 1; done
}
if [ "$STORY" = 1 ]; then
  echo "== demo story: Paris task (good seller paid, bad seller cheats, 500 tUSD8 blocked)"
  run_task "Plan a weekend in Paris: weather, EUR/USD rate, events and restaurant deals."
  echo "== waiting for the keeper to refund the cheater (about 70 s)"
  for _ in $(seq 1 60); do
    [ "$(curl -sf "$API/escrows" | jq '[.[] | select(.status=="refunded")] | length')" -ge 2 ] && break; sleep 3
  done
  echo "== second task: the cheater is now refused"
  run_task "Find events in Paris."
fi

cat <<INFO

Ready.
  dashboard   http://localhost:3000/app
  agent API   $API   (POST token: $TOKEN)
  chain       $FORK  (id 31337)
  vault       $VAULT
Explorer links point at the real explorer and will not find local transactions.
Ctrl+C stops everything.
INFO
wait
