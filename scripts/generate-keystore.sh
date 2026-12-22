#!/usr/bin/env bash
set -euo pipefail

KEYSTORE="motionframe-release.jks"
ALIAS="motionframe"

if [ -f "$KEYSTORE" ]; then
  echo "Keystore $KEYSTORE already exists. Remove or rename it first if you want a new one."
  exit 1
fi

echo "Generating release keystore for app.motionframe.studio..."
keytool -genkeypair -v \
  -keystore "$KEYSTORE" \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias "$ALIAS"

echo ""
echo "=== 1) Copy this SHA-256 fingerprint into public/.well-known/assetlinks.json ==="
keytool -list -v -keystore "$KEYSTORE" -alias "$ALIAS" | grep -i "SHA256:"

echo ""
echo "=== 2) Save this Base64 value as GitHub Secret ANDROID_KEYSTORE_BASE64 ==="
if base64 --help 2>&1 | grep -q -- "-w"; then
  base64 -w 0 "$KEYSTORE"
else
  base64 "$KEYSTORE" | tr -d '\n'
fi
echo ""
echo "Also add GitHub Secrets: ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS ($ALIAS), ANDROID_KEY_PASSWORD"
echo "IMPORTANT: NEVER commit $KEYSTORE to Git!"
