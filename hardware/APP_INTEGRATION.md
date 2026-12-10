# Mic devices in the Kanakku app

What is built, where it lives, and how to try it.

## Where the code is

| Part | File |
|---|---|
| Device endpoints (upload, list, Shop Mode pieces) | `kanakku-voice/netlify/functions/device.mjs` |
| Vercel routing (stays within the 12-function limit) | `kanakku-voice/api/shop-listen.mjs` + `rewrites` in `kanakku-voice/vercel.json` |
| Local / Docker routing | `kanakku-voice/server.mjs` |
| Settings → Mic devices, Bluetooth setup, "Listen with" switch | `kanakku-voice/public/devices.js` |
| Shop Mode with a device | `kanakku-voice/public/shop.js` (Device mode) |
| Bluetooth plugin + side-by-side test app | `android-app/` (`@capacitor-community/bluetooth-le`, `build-test-apk.sh`) |

## How it works

1. The device uploads a 15 s audio piece to `POST /api/device/audio` (checked with `DEVICE_KEY`). The server saves the device's
   name, battery and signal, and replies at once so the device never loses audio.
2. The audio is kept only while a phone has Shop Mode on **for that device**, and at most 10 minutes.
3. Shop Mode → "Listen with: <device>". Every 5 s the phone asks `POST /api/device/shop {mode:"next"}`. The server joins two
   pieces (~30 s), skips silence, sends the rest through the same Gemini listener as phone Shop Mode, deletes the audio and
   returns what was heard and found. Turning Shop Mode off gives the same summary and review as today.
4. Settings → Mic devices lists every device (online, battery, signal). In the Android app, "Set up a device" connects over
   Bluetooth: Wi-Fi networks, name, "Use this app's server", reboot.

## Server settings

- `DEVICE_KEY`: a secret the devices send. Set it in Vercel (and in `.env` for Docker). Without it the device endpoints reply 503.
- Upstash Redis (already connected) holds device status and the waiting audio. Docker without Redis keeps it in memory.

## Try it without touching the real app

1. Laptop: `cd kanakku-voice && PORT=8090 DEVICE_KEY=kanakku-dev GEMINI_API_KEY=… node server.mjs`
2. Phone build: `cd android-app && ./build-test-apk.sh http://<laptop-ip>:8090`, then install
   `android/app/build/outputs/apk/debug/app-debug.apk`. It is called **Kanakku Test** (`com.luxcima.kanakku.devtest`) and
   installs next to Kanakku.
3. Kanakku Test → Settings → Set up a device → turn the device off and on → Scan → connect → "Use this app's server".
4. Shop Mode → Listen with: the device → turn Shop Mode on and talk near the device.

iPhone: the website works (device list and Device mode), but Bluetooth setup is Android-only. Use nRF Connect on iPhone.

## Known limits

- Every logged-in account sees every device (fine for the demo; per-owner pairing is a later step).
- Each device upload with Shop Mode on stores ~640 KB in Redis for up to 10 minutes.
