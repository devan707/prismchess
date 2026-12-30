#!/bin/bash
# Installs the packages in bun.lock and makes sure nothing live can be reached.
set -euo pipefail
live=$(sed -nE 's#^(VITE_)?SUPABASE_URL="?https?://([^/"]+).*#\2#p' .env | sort -u)
# The addresses of the live game, its database, AI, email and payments lead nowhere on this computer.
for h in $live ai.gateway.lovable.dev api.openai.com api.resend.com api.stripe.com prismchess.app www.prismchess.app; do echo "127.0.0.1 $h"; done | sudo tee -a /etc/hosts
# Made-up keys for a database on this computer, in place of the live ones in .env.
node "$(dirname "$0")/keys.mjs" > .env
# The same packages, checked against the same fingerprints, from the public registry: Lovable's own copy isn't open to everybody.
sed -i -E 's#https://europe-west[0-9]+-npm\.pkg\.dev/lovable-core-prod/sandbox-npm-cache/#https://registry.npmjs.org/#g' bun.lock
npm install -g --silent bun@1.4.5
bun install --frozen-lockfile
