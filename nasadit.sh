#!/bin/bash
# Postaví web, nahraje ho na Cloudflare a oznámí změny Seznamu a Bingu.
# Potřebuje přihlášený wrangler ze složky server (npx wrangler login).
set -euo pipefail
cd "$(dirname "$0")"
python3 stavba.py
../server/node_modules/.bin/wrangler deploy
python3 oznam.py
