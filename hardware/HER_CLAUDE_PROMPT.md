# Prompt for her Claude

How to use: paste everything below the line into Claude, then attach or paste **PROTOCOL.md** right after it.

---

I'm building Kanakku (repo `Luxcima-L/kanakku-shop-mode`, branch `dev`): the web app and server in `kanakku-voice/` (Vercel project "kanakku-shop-mode", Upstash Redis, Supabase sync), and the Android app in `android-app/`, a Capacitor shell that opens the Vercel site. I'm not a coder, so please make the changes yourself, explain each step in plain words, and tell me exactly what to run.

We now have a small hardware device (a mic pendant, and a bigger "main" board) that records the shop's conversation. It sends audio to my server over Wi-Fi. The phone talks to it over Bluetooth to set it up. The exact rules are in PROTOCOL.md, attached below. Follow it exactly.

The device firmware, PROTOCOL.md and a laptop test server are in `hardware/` in my repo.

**Before changing anything,** read my existing code: the server routes, the app screens, and how Shop Mode records and transcribes today. Fit the new work into my structure and naming. Tell me in 5 lines what you found and your plan before you start.

**Please build, in this order:**

**Vercel limit: my project already has 12 functions in `kanakku-voice/api/`, the most the Hobby plan allows.** Don't add new files to `api/`. Put both device endpoints in ONE function, and make room by merging two small existing ones (for example logout into login, using a `mode`), or route the device URLs to an existing function with a `rewrites` entry in `vercel.json`. Keep the Netlify/Docker handler pattern (`netlify/functions/…`) the other endpoints use. Tell me which way you chose.

1. **Server: receive device audio.** Add `POST /api/device/audio`.
   - Check the `X-Device-Key` header against an environment variable `DEVICE_KEY`. Reply 401 if it's wrong.
   - Read the body: 480 000 bytes of raw 16 kHz, 16-bit mono PCM. Convert it to WAV (the code is in PROTOCOL.md).
   - Store it (Vercel Blob is fine), or send it straight into my existing transcription. Link it to the device id.
   - Save in Redis, under the `X-Device-Id`: name, battery %, signal (rssi), board, last_seen time, and last chunk number.
   - Reply quickly with `{"ok":true}`. `vercel.json` already sets `maxDuration` 60 for `api/*.mjs`, which covers the ~15 s each upload takes to arrive.

2. **Server: list devices.** Add `GET /api/devices`.
   - Return every device with name, battery %, rssi and last_seen.
   - Include `online`: true if seen in the last 40 seconds.

3. **App: Devices screen.**
   - Show a list of devices: name, online/offline dot, battery %, and Wi-Fi signal (strong/ok/weak).
   - Refresh every 10 seconds from `/api/devices`.

4. **App: Bluetooth setup** using the Capacitor plugin `@capacitor-community/bluetooth-le`.
   - My Android app is Capacitor 9 and loads the Vercel site, so the plugin is called from the web code (`kanakku-voice/public`), and only works inside the APK, not in a phone browser. Hide the Bluetooth buttons when it isn't available.
   - Check the plugin version supports Capacitor 9 before installing. Add it in `android-app/`, run `npx cap sync android`, and walk me through building the new APK in Android Studio.
   - Ask for Android permissions: BLUETOOTH_SCAN and BLUETOOTH_CONNECT (Android 12+), plus location for older Android. The plugin's `initialize()` does this.
   - My CSP in `vercel.json` must keep working; the plugin talks to native code, not the network, so it shouldn't need changes.
   - "Add device" button: scan filtered by service UUID `4b414e4b-4b55-4000-8000-000000000001`. Show the names found (`Kanakku-…`) and connect on tap.
   - The device has Bluetooth on only for 45 s after power-on (or while it has no Wi-Fi). Show the hint "Turn the device off and on, then tap Scan" and read "When Bluetooth is on" in PROTOCOL.md. Disconnect when the user leaves the settings page, so the device resumes uploading.
   - Right after connecting, request a larger MTU if the plugin allows it (Android usually negotiates 512 itself), then subscribe (`startNotifications`) to the Status characteristic. Commands are UTF-8 JSON written to the Command characteristic.
   - Device settings page:
     - Show its live status: Wi-Fi network, signal, battery, mic OK, uploads sent/failed.
     - Wi-Fi networks: list the saved ones, add one (with a "Scan" button that lists nearby networks), remove one.
     - Rename the device (for example "Pendant A", "Pendant B", "Main").
     - "Use my server" button: sends `set_server` with my Vercel URL + `/api/device/audio` and the same `DEVICE_KEY`.
     - Reboot button.
   - Show each command's reply (`ok` / `msg`) as a small message on screen.

5. **Shop Mode: choose the audio source.**
   - Add a switch: "Phone mic" (the current behaviour, keep it working exactly as is) or "Device" (pick one from the Devices list).
   - In Device mode, Shop Mode uses the audio chunks that device uploaded during the session, and runs them through the same transcription, summary and Save/Don't-save flow as today.

**Rules:**
- Don't break the existing phone-mic Shop Mode. It's our backup for the demo.
- Change one step at a time. After each step, tell me how to test it.
- If something in PROTOCOL.md is unclear, ask me before guessing.
