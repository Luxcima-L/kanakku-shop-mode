# Kanakku mic prototype

INMP441 mic -> NodeMCU (or ESP32) -> Wi-Fi -> laptop `receiver.py` -> WAV clips (next: speech-to-text).

## Wiring: INMP441 -> NodeMCU
| INMP441 | NodeMCU |
|---|---|
| VDD | 3V3 |
| GND | GND |
| SD  | D6 |
| SCK | D7 |
| WS  | D5 |
| L/R | GND |

Pins are fixed by the ESP8266 core (`core_esp8266_i2s.cpp`: data GPIO12, clock GPIO13, word select GPIO14).

## Tonight: Wi-Fi path test, no mic (about 20 min)
1. Plug the NodeMCU into the Mac. Arduino IDE → Tools → Port: a `cu.usbserial…` / `cu.wchusbserial…` port must appear (else: charge-only cable, swap it).
2. Laptop: `python3 receiver/receiver.py`. Note the IP it prints.
3. In `nodemcu_mic.ino`: `#define MODE MODE_TONE`, fill `WIFI_SSID`, `WIFI_PASS`, `RECEIVER_IP`. Laptop and NodeMCU on the same Wi-Fi (2.4 GHz; a phone hotspot works).
4. Upload. The receiver shows "mic connected" and a loudness bar pulsing every 0.5 s.
5. Open a clip in `receiver/clips/`: you hear beeps. Board + Wi-Fi + laptop path proven.

## Day-1 test (about 30 min after soldering)
1. Arduino IDE: open `nodemcu_mic/nodemcu_mic.ino`, board "NodeMCU 1.0 (ESP-12E Module)", upload. It starts in PROBE mode.
2. Serial Monitor at 115200. Talk or clap near the mic: `loudness` should jump.
   - It jumps: the mic works. If it's flat, set `MIC_SLOT = 1`, upload again, retry.
   - Stuck at 0 or ffffffff in both slots: the NodeMCU can't clock this mic (known 48-vs-64 clock risk). Switch to `esp32_mic/`.
3. Laptop: `python3 receiver/receiver.py`. Copy the IP it prints.
4. In the sketch: set `MODE MODE_STREAM`, Wi-Fi name/password, `RECEIVER_IP`. Upload.
5. Talk: the loudness bar moves and 30 s WAV clips land in `receiver/clips/`.

## ESP32 backup
`esp32_mic/esp32_mic.ino`: same stream format. Wiring SD->GPIO32, SCK->GPIO14, WS->GPIO15, L/R->GND. Needs the "esp32 by Espressif" (v3.x) board package. Not compiled yet (package not installed).
