#!/bin/bash
set -euo pipefail

PROJECT_ID="almanar-finance"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
FIREBASE_DIR="$ROOT/firebase"
MOBILE_DIR="$ROOT/mobile"

cd "$FIREBASE_DIR"

echo ""
echo "=== Al Manar Firebase Auto-Setup ==="
echo "Project: $PROJECT_ID"
echo "Account: m.h.hamad708@gmail.com"
echo ""

if ! npx firebase login:list 2>/dev/null | grep -q "@"; then
  echo "Opening browser to sign in with Google..."
  npx firebase login --no-localhost
fi

echo ""
echo "Linking project..."
npx firebase use "$PROJECT_ID"

echo ""
echo "Checking for Web app..."
APPS_JSON=$(npx firebase apps:list WEB --project "$PROJECT_ID" --json 2>/dev/null || echo '{"result":[]}')
APP_ID=$(echo "$APPS_JSON" | python3 -c "
import json,sys
try:
  data=json.load(sys.stdin)
  apps=data.get('result',[]) or data.get('apps',[]) or []
  if apps:
    print(apps[0].get('appId',''))
except: pass
" 2>/dev/null)

if [ -z "$APP_ID" ]; then
  echo "Creating Web app..."
  CREATE_JSON=$(npx firebase apps:create WEB "Al Manar Mobile" --project "$PROJECT_ID" --json)
  APP_ID=$(echo "$CREATE_JSON" | python3 -c "import json,sys; print(json.load(sys.stdin).get('appId',''))")
fi

if [ -z "$APP_ID" ]; then
  echo "Could not find or create Web app. Add one manually in Firebase Console."
  open "https://console.firebase.google.com/project/${PROJECT_ID}/settings/general"
  exit 1
fi

echo "Web app ID: $APP_ID"
echo ""
echo "Fetching SDK config..."

SDK_JSON=$(npx firebase apps:sdkconfig WEB "$APP_ID" --project "$PROJECT_ID" --json)

python3 <<PY
import json, os, re

sdk = json.loads('''$SDK_JSON''')
cfg = sdk.get('sdkConfig') or sdk.get('result', {}).get('sdkConfig') or sdk

if not cfg:
    raise SystemExit('Could not parse SDK config')

env_path = os.path.join("$MOBILE_DIR", ".env")
lines = [
    f"EXPO_PUBLIC_FIREBASE_API_KEY={cfg['apiKey']}",
    f"EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN={cfg['authDomain']}",
    f"EXPO_PUBLIC_FIREBASE_PROJECT_ID={cfg['projectId']}",
    f"EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET={cfg['storageBucket']}",
    f"EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID={cfg['messagingSenderId']}",
    f"EXPO_PUBLIC_FIREBASE_APP_ID={cfg['appId']}",
    "EXPO_PUBLIC_UPLOAD_WORKER_URL=",
]
with open(env_path, "w") as f:
    f.write("\n".join(lines) + "\n")

print(f"✓ Wrote {env_path}")
for line in lines:
    if "API_KEY" in line:
        print(f"  {line[:40]}...")
    else:
        print(f"  {line}")
PY

echo ""
echo "Deploying Firestore security rules..."
npx firebase deploy --only firestore:rules --project "$PROJECT_ID"

echo ""
echo "=== Done! ==="
echo ""
echo "Start Expo:"
echo "  cd $MOBILE_DIR && npm start"
echo ""
read -rp "Start Expo now? [y/N] " START
if [[ "$START" =~ ^[Yy]$ ]]; then
  cd "$MOBILE_DIR"
  npm start
fi
