#!/bin/sh
# Builds "Kanakku Test" for trying the mic devices: app id com.luxcima.kanakku.devtest, so it installs NEXT TO
# the real Kanakku app and never replaces it. It opens the server you give (e.g. the laptop test server).
#   ./build-test-apk.sh http://192.168.1.5:8090
# For a protected Vercel preview, also set VERCEL_BYPASS (Vercel → Settings → Deployment Protection →
# Protection Bypass for Automation). The APK then carries that secret: don't share it outside the team.
#   VERCEL_BYPASS=... ./build-test-apk.sh https://<branch-preview>.vercel.app
# Output: android/app/build/outputs/apk/debug/app-debug.apk
set -e
URL=${1:?usage: ./build-test-apk.sh http://<laptop-ip>:<port>}
cd "$(dirname "$0")"
npx cap sync android
CFG=android/app/src/main/assets/capacitor.config.json
node -e '
const fs = require("fs"), [cfg, url] = process.argv.slice(1);
const c = JSON.parse(fs.readFileSync(cfg, "utf8"));
c.server = { ...(c.server || {}), url, cleartext: url.startsWith("http:") };
c.android = { ...(c.android || {}), allowMixedContent: true, webContentsDebuggingEnabled: true };
fs.writeFileSync(cfg, JSON.stringify(c, null, 2));
' "$CFG" "$URL"
(cd android && ./gradlew -q assembleDebug -PkanakkuTest -PtestUrl="${URL%/}" ${VERCEL_BYPASS:+-PvercelBypass="$VERCEL_BYPASS"})
npx cap copy android >/dev/null   # put the real app's settings back for normal builds
echo "Built: android/app/build/outputs/apk/debug/app-debug.apk  (Kanakku Test -> $URL)"
