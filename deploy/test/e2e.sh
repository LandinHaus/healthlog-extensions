#!/usr/bin/env bash
# Starts the Compose example behind a stub auth service and checks the forward-auth boundary.
# Needs the image ghcr.io/landinhaus/ownpulse:latest present locally. COMPOSE picks the compose command.
set -euo pipefail
cd "$(dirname "$0")/.."
compose=(${COMPOSE:-docker compose} -p ownpulse-test -f compose.yaml -f test/compose.test.yaml)
body=$(mktemp)
export OWNPULSE_HOST=:8080 FORWARD_AUTH_UPSTREAM=auth:9091
cleanup() {
  local status=$?
  rm -f "$body"
  ((status == 0)) || "${compose[@]}" -f test/compose.echo.yaml logs || true
  "${compose[@]}" -f test/compose.echo.yaml down -v >/dev/null 2>&1 || true
}
trap cleanup EXIT

# expect <auth answer> <path> <status and body>: request through the proxy with a forged user header.
expect() {
  local got=''
  for _ in $(seq 1 30); do
    # Retry until the proxy and its upstreams answer.
    got=$(curl -s -w '%{http_code}' -o "$body" -H "X-Test-Auth: $1" -H 'Remote-User: forged' "http://127.0.0.1:8080$2") || got=''
    [[ $got != '' && $got != 000 && $got != 502 ]] && break
    sleep 1
  done
  got="$got $(cat "$body" 2>/dev/null)"
  if [[ $got != "$3" ]]; then
    echo "auth $1, $2: expected '$3', got '$got'" >&2
    exit 1
  fi
  echo "auth $1, $2: ok"
}

"${compose[@]}" up -d
expect allow /health '200 {"status":"ok"}'
expect deny /health '401 '

"${compose[@]}" -f test/compose.echo.yaml up -d
expect allow / '200 user=synthetic-user'
expect noheader / '200 user='
expect deny / '401 '
