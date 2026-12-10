/*
  Kanakku mic: ESP32 DevKit + INMP441.
  MODE_PROBE : no Wi-Fi. Prints loudness to Serial Monitor (115200). Clap = number jumps.
  MODE_STREAM: 16 kHz 16-bit mono PCM over TCP to the laptop receiver (receiver.py).
  Board package: esp32 by Espressif. Board: "ESP32 Dev Module".

  Wiring (INMP441 -> ESP32 DevKit):
    VDD -> 3V3   GND -> GND   L/R -> GND
    SCK -> D14   WS  -> D15   SD  -> D32
  LEDs (each: GPIO -> 330 ohm -> LED long leg; LED short leg -> GND). Traffic-light scheme:
    Yellow -> D27 : "working on it". Slow blink = joining Wi-Fi, steady = finding the app.
    Green  -> D25 : "listening". Glows dim while recording, goes bright when it hears a voice.
    Red    -> D26 : "needs you". Off in normal use. Steady = can't reach Wi-Fi/app for 20 s+,
                    fast blink = mic not found (check wiring).
  On-board blue LED (GPIO2) is on whenever green is.
  MODE_LEDTEST: no mic or Wi-Fi needed. Green, yellow, red light in turn, then green fades up.
*/
#include <WiFi.h>
#include <ESP_I2S.h>

#define MODE_PROBE 0
#define MODE_STREAM 1
#define MODE_LEDTEST 2
#define MODE MODE_LEDTEST

#if __has_include("secrets.h")
#include "secrets.h"  // your Wi-Fi name and password; not committed (copy secrets.example.h)
#endif
#ifndef WIFI_SSID_STR
#define WIFI_SSID_STR ""
#define WIFI_PASS_STR ""
#endif
const char *WIFI_SSID = WIFI_SSID_STR;
const char *WIFI_PASS = WIFI_PASS_STR;
const char *RECEIVER_IP = "192.168.1.5";  // laptop IP (receiver prints it)
const uint16_t RECEIVER_PORT = 5005;

const int PIN_SCK = 14, PIN_WS = 15, PIN_SD = 32, PIN_LED = 2, PIN_GREEN = 25, PIN_RED = 26, PIN_YELLOW = 27;
const uint8_t GREEN_DIM = 25, GREEN_BRIGHT = 255;  // 0-255
const uint32_t VOICE_RMS = 900;                      // above this = someone talking
const uint32_t SAMPLE_RATE = 16000;

I2SClass i2s;
WiFiClient client;
int32_t raw[256];
int16_t pcm[256];

void green(uint8_t level) { ledcWrite(PIN_GREEN, level); digitalWrite(PIN_LED, level > 0); }
void red(bool on) { digitalWrite(PIN_RED, on); }
void yellow(bool on) { digitalWrite(PIN_YELLOW, on); }
uint32_t blockRms(size_t n) { uint64_t sq = 0; for (size_t i = 0; i < n; i++) sq += (int32_t)pcm[i] * pcm[i]; return n ? sqrt((double)sq / n) : 0; }

size_t readBlock() {
  size_t n = i2s.readBytes((char *)raw, sizeof(raw)) / sizeof(int32_t);
  for (size_t i = 0; i < n; i++) pcm[i] = (int16_t)(raw[i] >> 14);  // 24-bit left-aligned -> 16-bit, ~4x gain
  return n;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT); pinMode(PIN_RED, OUTPUT); pinMode(PIN_YELLOW, OUTPUT);
  ledcAttach(PIN_GREEN, 5000, 8);  // PWM so green can glow dim or bright
#if MODE == MODE_LEDTEST
  Serial.println("LEDTEST: green, yellow, red in turn, then green fades up");
  return;
#endif
  i2s.setPins(PIN_SCK, PIN_WS, -1, PIN_SD);
  // 32-bit slots give the 64 clocks/frame the INMP441 wants.
  if (!i2s.begin(I2S_MODE_STD, SAMPLE_RATE, I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT)) {
    Serial.println("I2S init failed: check wiring");
    while (1) { red(!digitalRead(PIN_RED)); delay(100); }
  }
#if MODE == MODE_STREAM
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  WiFi.setSleep(false);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED) {
    yellow(!digitalRead(PIN_YELLOW)); red(millis() - t0 > 20000); delay(400); Serial.print(".");
  }
  red(false); yellow(true);
  Serial.printf("\nIP %s\n", WiFi.localIP().toString().c_str());
#else
  Serial.println("PROBE: talk or clap near the mic");
#endif
}

#if MODE == MODE_LEDTEST
void loop() {
  green(GREEN_BRIGHT); Serial.println("green"); delay(600); green(0);
  yellow(true); Serial.println("yellow"); delay(600); yellow(false);
  red(true); Serial.println("red"); delay(600); red(false);
  Serial.println("green fade"); for (int v = 0; v <= 255; v += 5) { green(v); delay(15); } delay(300); green(0); delay(400);
}
#elif MODE == MODE_PROBE
void loop() {
  uint32_t t0 = millis(); int32_t peak = 0; uint64_t sq = 0; uint32_t cnt = 0; int32_t rawSample = 0;
  while (millis() - t0 < 200) {
    size_t n = readBlock();
    for (size_t i = 0; i < n; i++) { int32_t v = pcm[i]; if (abs(v) > peak) peak = abs(v); sq += (int64_t)v * v; cnt++; }
    if (n) rawSample = raw[0];
  }
  uint32_t rms = cnt ? (uint32_t)sqrt((double)sq / cnt) : 0;
  int bars = min(50, (int)(rms / 100));
  Serial.printf("rms %6u peak %6d raw %08lx |", rms, peak, (unsigned long)rawSample);
  for (int i = 0; i < bars; i++) Serial.print('#');
  Serial.println();
  green(rms > VOICE_RMS ? GREEN_BRIGHT : GREEN_DIM);
}
#else
void loop() {
  if (!client.connected()) {
    static uint32_t lostSince = 0;
    green(0); yellow(true);
    if (!lostSince) lostSince = millis();
    red(millis() - lostSince > 20000);
    if (!client.connect(RECEIVER_IP, RECEIVER_PORT)) { delay(1000); return; }
    client.setNoDelay(true);
    lostSince = 0; red(false); yellow(false); green(GREEN_DIM);
    Serial.println("Streaming");
  }
  size_t n = readBlock();
  client.write((const uint8_t *)pcm, n * sizeof(int16_t));
  static uint32_t lastVoice = 0;
  if (blockRms(n) > VOICE_RMS) lastVoice = millis();
  green(millis() - lastVoice < 400 ? GREEN_BRIGHT : GREEN_DIM);  // hold bright briefly so it doesn't flicker
}
#endif
