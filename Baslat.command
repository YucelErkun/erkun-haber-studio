#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Erkun Haber Studio için Node.js gerekir: https://nodejs.org (LTS sürümünü kurun)"
  exit 1
fi
(sleep 2; command -v open >/dev/null 2>&1 && open http://localhost:4173 || xdg-open http://localhost:4173) >/dev/null 2>&1 &
exec node server/index.js
