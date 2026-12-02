#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo "=== Step 1: Update iPhone provisioning profile ==="
./scripts/setup-iphone-credentials.exp

echo ""
echo "=== Step 2: Re-sign IPA for iPhone install ==="
npx eas-cli build:resign \
  --platform ios \
  --id cf3ceae7-9791-459d-94e7-cafcbf93b7fe \
  --target-profile preview \
  --non-interactive \
  --wait
