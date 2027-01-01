#!/bin/bash
# Runs a private copy of flowxel.com, with the sales desk, on this computer. Stop it with Ctrl+C.
# On a Mac the first start can take a couple of minutes, because it watches every folder of the site for changes.
# The page and desk open at http://localhost:8787/talk/ and http://localhost:8787/talk/desk/
cd "$(dirname "$0")/../.." || exit 1
port="${PORT:-8787}"
echo "Sales desk:     http://localhost:$port/talk/desk/"
echo "Customer page:  http://localhost:$port/talk/"
exec npx --yes wrangler@4 dev --ip 127.0.0.1 --port "$port" --var TALK_OPEN:1 "$@"
