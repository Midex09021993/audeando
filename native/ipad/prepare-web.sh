#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
npm run build:ipad
rm -rf native/ipad/web
mkdir -p native/ipad
cp -R dist native/ipad/web
printf "\nAUDEANDO iPad web bundle prepared at: %s/native/ipad/web\n" "$ROOT"
printf "Add the web folder to the iPad Xcode target as a folder reference and include it in Copy Bundle Resources.\n"
