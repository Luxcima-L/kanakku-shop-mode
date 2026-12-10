# Kanakku device protocol (firmware v1.0.0)

This is the contract between the Kanakku device and the Kanakku app and its server. The firmware in `kanakku_device/kanakku_device.ino` is the source of truth.

There are two kinds of device, both running the same firmware:

| Device | Board | Default name | `board` value |
|---|---|---|---|
| Main build | ESP32 DevKit | `Main` | `esp32-devkit` |
| Pendant | Seeed XIAO ESP32C3 | `Pendant` | `xiao-esp32c3` |

Each device has a fixed **device id** made from its chip: `kn-` followed by 6 hex characters, for example `kn-a1b2c3`. Rename a device with `set_name`; the id never changes.

---

## 1. Audio upload (device → server, over Wi-Fi)

The device joins the strongest of up to 5 saved Wi-Fi networks. It then POSTs audio to the **server URL** without stopping.

- **Default server URL:** `http://192.168.1.5:5080/api/device/audio` (the laptop test server).
- **Change it** over Bluetooth with `set_server`.
- **Both `http://` and `https://` work.** HTTPS skips certificate checks (a hackathon shortcut).

### Request

```
POST <path from server URL> HTTP/1.1
Host: <host>
Content-Type: application/octet-stream
Content-Length: 480000
Connection: keep-alive
X-Device-Id: kn-a1b2c3
X-Device-Name: Pendant A
X-Device-Key: kanakku-dev
...
<480000 bytes of audio>
```

- **Body:** raw PCM, **16 000 Hz, 16-bit signed, little-endian, mono**. It has no header.
- **Size:** one chunk is **15 s**, which is 16000 × 2 × 15 = **480 000 bytes**.
  - `Content-Length` is always set. The device never uses chunked request encoding.
  - This is well under Vercel's 4.5 MB request body limit.
- **Timing:** the body arrives at real-time speed, so one request takes about 15 s to send. Allow at least 30 s on the server function (Vercel `maxDuration`).
- **Connection:** the device reuses the same connection (keep-alive) for the next chunk.
  - If the reply says `Connection: close`, has no `Content-Length`, or uses `Transfer-Encoding`, the device reconnects instead.

### Headers

| Header | Meaning |
|---|---|
| `X-Device-Id` | Fixed id, for example `kn-a1b2c3`. Use it as the database key. |
| `X-Device-Name` | Name shown to the user (1–20 plain ASCII characters), for example `Pendant A`. |
| `X-Device-Key` | Shared secret. Reject with 401 if it doesn't match. Default `kanakku-dev`; change it with `set_server`. |
| `X-Board` | `esp32-devkit` or `xiao-esp32c3`. |
| `X-Fw` | Firmware version, for example `1.0.0`. |
| `X-Sample-Rate` | `16000`. |
| `X-Bits` | `16`. |
| `X-Channels` | `1`. |
| `X-Chunk-Seq` | Chunk counter, starting at 0 on every boot. It increases only after a chunk is accepted with a 2xx reply. |
| `X-Battery-Pct` | 0–100, or `-1` if unknown (see Known limits). |
| `X-Battery-Mv` | Battery voltage in millivolts, or `-1`. |
| `X-Rssi` | Wi-Fi signal strength in dBm. -50 is strong; below -80 is weak. |
| `X-Dropped-Bytes` | Audio bytes lost since the previous chunk because the buffer was full (slow network). `0` means no gap. |

### Reply

- Any **2xx** reply counts as success. Reply quickly with a small JSON body and a `Content-Length`, for example `{"ok":true,"seq":12}`.
- Anything else is a failure. The device drops the connection, waits 1 s, and reconnects.
  - The failed chunk is **not** resent.
  - After 20 s of failures the device's red LED turns on.

### Gaps

- **Lost audio within a chunk:** `X-Dropped-Bytes > 0` means audio was lost before this chunk started.
- **Reconnects:** the device flushes its buffer on every new connection, so audio between a failure and the reconnect is lost.
- **Reboots:** a sequence number that goes back to 0 means the device rebooted.
- **Practical rule:** treat each chunk as a standalone 15 s clip. Don't assume consecutive chunks join up exactly.

### Turning a chunk into WAV (for speech-to-text)

Put a 44-byte WAV header in front of the raw bytes:

```js
function pcmToWav(pcm /* Buffer */, rate = 16000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);   // PCM
  h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
```

Most speech-to-text APIs also accept raw `audio/L16; rate=16000` or `linear16` directly.

### Online / offline

A device sends a chunk every ~15 s while it's working. Show it as **online** if `last_seen` is under 40 s old.

---

## 2. Bluetooth LE (phone ↔ device): setup and status

The app uses Bluetooth to find a device, see its status, and configure it (Wi-Fi networks, name, server). Audio does **not** go over Bluetooth in v1.

### Discovery

- **Advertises service UUID:** `4b414e4b-4b55-4000-8000-000000000001`. Scan with this UUID as a filter.
- **Name:** `Kanakku-<name>`, for example `Kanakku-Pendant`. It's in the scan response packet, so read it from the scan result's local name.
- **After a rename,** the Bluetooth name changes only after a reboot. Uploads use the new name immediately.

### When Bluetooth is on (important for the app)

Bluetooth and Wi-Fi share one radio on these boards. With both running, uploads stalled, so the device switches Bluetooth fully off while it uploads:

| Situation | Bluetooth | Uploads |
|---|---|---|
| First **45 s** after power-on (setup window) | On | Paused |
| No saved Wi-Fi in range | On | Not possible anyway |
| Server unreachable for 30 s+ | On and off in turns (30 s Bluetooth, 30 s upload retry) | Retried in the off turns |
| A phone is connected | Stays on until the phone disconnects | Paused |
| Normal: Wi-Fi up, uploads working | **Off** | Running |

**For the app:** to change settings on a device that is uploading fine, the user power-cycles it (or presses its reset button) and connects within 45 s. Show that hint on the "Add device" screen. Disconnect when done, so uploads resume.

### GATT

| Characteristic | UUID | Properties | Use |
|---|---|---|---|
| Status | `4b414e4b-4b55-4000-8000-000000000002` | read, notify | Status JSON, plus every reply (acks, scan results) |
| Command | `4b414e4b-4b55-4000-8000-000000000003` | write, write-without-response | Send one JSON command as UTF-8 text |
| Audio | `4b414e4b-4b55-4000-8000-000000000004` | notify | **Reserved for v2. Sends nothing yet.** |

**The app must call `requestMTU(512)` right after connecting (Android).** The default MTU only fits 20 bytes, and replies are JSON of up to a few hundred bytes. Notifications longer than MTU−3 get cut off.

After connecting, subscribe to Status notifications. While a phone is connected, the device pushes status **every 3 s**, and pushes each command reply as soon as it's ready.

### Status JSON

```json
{
  "t": "status",
  "id": "kn-a1b2c3",
  "name": "Pendant A",
  "server": { "url": "https://kanakku-shop-mode.vercel.app/api/device/audio",
              "ok": true, "http": 200, "sent": 42, "failed": 1 },
  "fw": "1.0.0",
  "board": "xiao-esp32c3",
  "bat": { "pct": 80, "mv": 4010 },
  "mic": true,
  "wifi": { "ok": true, "ssid": "MyPhone", "ip": "192.168.43.12", "rssi": -55 },
  "nets": ["ShopWiFi", "MyPhone"],
  "up": 1234
}
```

- `wifi.ssid`, `wifi.ip` and `wifi.rssi` appear only when `wifi.ok` is true.
- `server.ok` means the last chunk was accepted.
- `server.http` is the last HTTP status, or -1 if there was no reply.
- `server.sent` and `server.failed` count chunks.
- `mic: false` means the mic isn't found (wiring problem).
- `up` is seconds since boot.
- `nets` lists the saved network names. Passwords are never sent back.

### Commands (write to Command)

| Command | Example | Reply on Status |
|---|---|---|
| status | `{"cmd":"status"}` | a status JSON |
| add_wifi | `{"cmd":"add_wifi","ssid":"MyPhone","pass":"secret123"}` | `{"t":"ack","cmd":"add_wifi","ok":true,"msg":"saved"}` |
| remove_wifi | `{"cmd":"remove_wifi","ssid":"MyPhone"}` | ack, `msg` `"removed"` or `"not found"` |
| set_name | `{"cmd":"set_name","name":"Pendant A"}` | ack, `"saved; Bluetooth name updates after reboot"` |
| set_server | `{"cmd":"set_server","url":"https://kanakku-shop-mode.vercel.app/api/device/audio","key":"<secret>"}` | ack, `"saved"` |
| scan | `{"cmd":"scan"}` | ack `"scanning"`, then one `{"t":"scan_item","ssid":"MyPhone","rssi":-50,"open":false}` per network (up to 10, strongest first not guaranteed), then `{"t":"scan_done","count":N}`. Collect items until scan_done. |
| reboot | `{"cmd":"reboot"}` | ack `"rebooting"`, then the device restarts |

**Ack shape:** `{"t":"ack","cmd":"<cmd>","ok":true|false,"msg":"<text>"}`. Anything that isn't valid JSON gets `{"t":"ack","cmd":"?","ok":false,"msg":"bad json"}`.

**Rules and limits:**
- **Saved networks:**
  - Up to 5 Wi-Fi networks are saved, and they survive a power-off.
  - Adding a 6th removes the **oldest** one.
  - Adding a network name that's already saved updates its password.
- **SSID and password length:** SSID 1–32 characters, password up to 63. Use an empty `pass` for open networks.
- **Device name:** 1–20 plain ASCII characters.
- **Server URL:** must start with `http://` or `https://`. Leaving out `key` keeps the current key.
- **Commands per write:** one command per write, up to 383 bytes.
- **When changes apply:** changes to the network list apply straight away; the device disconnects and rejoins.
- **Scanning:** scan only when needed, because it briefly interrupts Wi-Fi.
- **Security:** commands, including Wi-Fi passwords, go over Bluetooth **unencrypted**, with no pairing. That's acceptable for a hackathon demo and not for a real product.
- **USB serial:** the same JSON commands work over USB serial (115200 baud, one per line), and replies print there too.

---

## 3. LEDs

| LED | Meaning |
|---|---|
| Yellow, slow blink | Joining Wi-Fi |
| Yellow, steady | Wi-Fi OK, reaching the server |
| Green, dim | Listening and uploading |
| Green, bright | Hearing a voice right now |
| Red, steady | No Wi-Fi or server for 20 s+ (yellow stays on alongside) |
| Red, fast blink | Mic not found (check wiring) |
| Red, short blip every 4 s | Battery under 15% |
| Yellow, fast flicker for 2 s | A phone just connected over Bluetooth |

**Pins:**
- **Main:** green D25, red D26, yellow D27.
- **Pendant:** green D4, red D5, yellow D10.
- **Each LED:** pin → LED long leg; short leg → resistor (100 Ω–1 kΩ) → GND. Several LEDs can share one resistor to GND.

---

## 4. Known limits (v1)

- **No audio over Bluetooth yet.** The Audio characteristic is reserved and sends nothing. If Wi-Fi is down, audio is lost, not buffered.
- **Battery %:**
  - **Pendant:** reported only if a 100 kΩ / 100 kΩ divider is fitted (BAT+ → 100k → A0 → 100k → GND).
  - **Main board:** always reports `-1`.
  - **Pendant without the divider:** the reading may be garbage.
  - **On USB power:** the reading shows the charger voltage (about 100%).
- **Retry timing:** while no saved network is in range, the device retries every few seconds, and each attempt can block command handling for up to 3 s. Commands are queued (4 deep) and run afterwards.
- **No resend:** failed chunks are dropped, not retried.
- **Timeouts:** a request takes ~15 s, so set the server function timeout to 30 s or more.

---

## 5. Test tools on the laptop

**Test server** (stands in for the Vercel server, same API):

```
cd hardware/receiver
python3 device_server.py          # port 5080, key "kanakku-dev"
```

- Saves each chunk as `clips/<device-id>/<HHMMSS>-<seq>.wav`.
- Prints one line per chunk: name, battery, signal, dropped bytes.
- `GET http://<laptop-ip>:5080/api/devices` returns the device list as JSON (`online` = seen in the last 40 s).
- Change the port with the `PORT` environment variable and the key with `KANAKKU_DEVICE_KEY`.
- **Live waveform:** open `http://localhost:5080/live`. It shows the mic in realtime (under 0.2 s delay) and can play it live.
  - This uses a dev-only UDP stream: the device sends raw audio to UDP port 5081 on the same host as the server URL, **only when that URL starts with `http://`**.
  - With an `https://` server (Vercel) the live stream is off. The app and the Vercel server don't need to handle it.

**Bluetooth console** (does what the phone app will do):

```
pip install bleak
python3 hardware/tools/ble_console.py                                   # find device, print status
python3 hardware/tools/ble_console.py '{"cmd":"scan"}'
python3 hardware/tools/ble_console.py '{"cmd":"add_wifi","ssid":"MyPhone","pass":"secret123"}'
python3 hardware/tools/ble_console.py '{"cmd":"set_server","url":"https://<app>.vercel.app/api/device/audio","key":"<secret>"}'
```

It connects to the first Kanakku device it finds, prints its status, sends the command and prints the replies.
