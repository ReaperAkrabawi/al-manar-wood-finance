#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
WORKSPACE_ROOT="$(cd .. && pwd)"

if [[ -d "$WORKSPACE_ROOT/.tools/jdk-17.0.19+10/Contents/Home" ]]; then
  export JAVA_HOME="${JAVA_HOME:-$WORKSPACE_ROOT/.tools/jdk-17.0.19+10/Contents/Home}"
else
  export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home 2>/dev/null || true)}"
fi
export ANDROID_HOME="${ANDROID_HOME:-$WORKSPACE_ROOT/.tools/android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

if [[ -z "${JAVA_HOME:-}" || ! -d "$JAVA_HOME" ]]; then
  echo "ERROR: Java JDK not found. Install Temurin 17+ or set JAVA_HOME."
  exit 1
fi

if [[ ! -d "$ANDROID_HOME/build-tools" ]]; then
  echo "ERROR: Android SDK not found at $ANDROID_HOME"
  exit 1
fi

platform="${1:-}"
if [[ "$platform" != "android" && "$platform" != "ios" && "$platform" != "all" ]]; then
  echo "Usage: $0 <android|ios|all>"
  exit 1
fi

if [[ "$platform" == "ios" || "$platform" == "all" ]]; then
  if [[ ! -d /Applications/Xcode.app ]]; then
    echo "ERROR: Full Xcode is required for local iOS builds."
    echo "Install Xcode from the App Store, then run:"
    echo "  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer"
  elif [[ "$platform" == "ios" ]]; then
    :
  else
    platform="android"
    echo "Skipping iOS — Xcode not installed. Building Android only."
  fi
fi

echo "JAVA_HOME=$JAVA_HOME"
echo "ANDROID_HOME=$ANDROID_HOME"
echo ""

run_platform() {
  local p="$1"
  local ext="apk"
  [[ "$p" == "ios" ]] && ext="ipa"
  local out="dist/almanar-preview.${ext}"
  echo "=== Local EAS build: $p (preview) → $out ==="
  npx eas-cli build --local --platform "$p" --profile preview --non-interactive --output "$out"
}

case "$platform" in
  android)
    mkdir -p dist
    run_platform android
  ;;
  ios)
    mkdir -p dist
    run_platform ios
  ;;
  all)
    mkdir -p dist
    run_platform android
    if [[ -d /Applications/Xcode.app ]]; then
      run_platform ios
    fi
  ;;
esac

echo ""
echo "Done. Check mobile/dist/ or the path printed by EAS above."
