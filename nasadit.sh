#!/bin/bash
# Ruční nahrání webu na Cloudflare z Macu. Běžně není potřeba, po pushi web nahraje GitHub.
# Je nutné jen po změně adres (routes) ve wrangler.jsonc.
# Potřebuje přihlášený wrangler ze složky server (npx wrangler login).
set -euo pipefail
cd "$(dirname "$0")"
python3 stavba.py
../server/node_modules/.bin/wrangler deploy
python3 oznam.py
