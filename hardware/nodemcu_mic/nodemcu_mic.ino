/*
  Kanakku mic: NodeMCU (ESP8266) + INMP441 -> Wi-Fi -> laptop receiver.

  Wiring (INMP441 -> NodeMCU). Pins fixed by the ESP8266 core (core_esp8266_i2s.cpp):
    VDD -> 3V3
    GND -> GND
    SD  -> D6 (GPIO12, I2S data in)
    SCK -> D7 (GPIO13, I2S bit clock)
    WS  -> D5 (GPIO14, I2S word select)
    L/R -> GND (mic talks on the left slot)

  Modes (set MODE below):
    MODE_PROBE  : no Wi-Fi. Prints raw I2S words to Serial (115200) once a second,
                  plus a loudness number. Use this first: talk/clap and watch it move.
    MODE_STREAM : joins Wi-Fi, streams 16 kHz, 16-bit mono PCM over TCP to the
                  laptop running receiver/receiver.py.
    MODE_TONE   : no mic needed. Joins Wi-Fi and streams a beeping 440 Hz test
                  tone to the receiver. Proves board + Wi-Fi + laptop path today.

  Known risk: the INMP441 datasheet wants 64 clock cycles per sample frame; the
  ESP8266 core gives 48 in 24-bit mode. If PROBE shows only 0 / -1 / stuck values
  while you talk, the NodeMCU can't drive this mic: switch to esp32_mic.
*/
#include <ESP8266WiFi.h>
#include <I2S.h>

#define MODE_PROBE 0
#define MODE_STREAM 1
#define MODE_TONE 2
#define MODE MODE_TONE

#if __has_include("secrets.h")
#include "secrets.h"  // your Wi-Fi name and password; not committed (copy secrets.example.h)
#endif
#ifndef WIFI_SSID_STR
#define WIFI_SSID_STR ""
#define WIFI_PASS_STR ""
#endif
const char *WIFI_SSID = WIFI_SSID_STR;
const char *WIFI_PASS = WIFI_PASS_STR;
const char *RECEIVER_IP = "192.168.1.5"; // laptop IP (receiver prints it)
const uint16_t RECEIVER_PORT = 5005;

const long SAMPLE_RATE = 16000;
// Which half of each raw word carries the mic. PROBE tells you; 0 = left, 1 = right.
const int MIC_SLOT = 0;

WiFiClient client;
int16_t outBuf[256];
size_t outLen = 0;

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\nKanakku mic (NodeMCU) starting");

#if MODE != MODE_TONE
  if (!I2S.begin(I2S_PHILIPS_MODE, SAMPLE_RATE, 24)) {
    Serial.println("I2S init failed");
    while (1) delay(1000);
  }
#endif

#if MODE != MODE_PROBE
  WiFi.mode(WIFI_STA);
  WiFi.setSleepMode(WIFI_NONE_SLEEP);  // fewer audio dropouts
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) { delay(300); Serial.print("."); }
  Serial.printf("\nIP %s\n", WiFi.localIP().toString().c_str());
#endif
}

#if MODE == MODE_PROBE
void loop() {
  static uint32_t last = 0;
  static int32_t raw[8];
  static uint8_t n = 0;
  static int64_t sumSq = 0;
  static uint32_t count = 0;

  int32_t w = I2S.read();  // blocking, one 32-bit word
  if (n < 8) raw[n++] = w;
  int16_t s = (MIC_SLOT == 0) ? (int16_t)(w >> 16) : (int16_t)(w & 0xffff);
  sumSq += (int32_t)s * s;
  count++;

  if (millis() - last > 1000) {
    last = millis();
    Serial.print("raw:");
    for (uint8_t i = 0; i < n; i++) Serial.printf(" %08lx", (unsigned long)raw[i]);
    uint32_t rms = count ? (uint32_t)sqrt((double)sumSq / count) : 0;
    Serial.printf("  | words/s=%lu  loudness=%lu\n", (unsigned long)count, (unsigned long)rms);
    n = 0; sumSq = 0; count = 0;
  }
}
#elif MODE == MODE_TONE
void loop() {
  static uint32_t sampleIdx = 0;
  static uint32_t nextSend = 0;
  if (!client.connected()) {
    Serial.printf("Connecting to %s:%u\n", RECEIVER_IP, RECEIVER_PORT);
    if (!client.connect(RECEIVER_IP, RECEIVER_PORT)) { delay(1000); return; }
    client.setNoDelay(true);
    Serial.println("Streaming test tone");
    nextSend = micros();
  }
  // Pace to real time: 256 samples every 16 ms at 16 kHz.
  if ((int32_t)(micros() - nextSend) < 0) return;
  nextSend += 256UL * 1000000UL / SAMPLE_RATE;
  for (size_t i = 0; i < 256; i++, sampleIdx++) {
    bool beepOn = (sampleIdx / (SAMPLE_RATE / 2)) % 2 == 0;  // 0.5 s on, 0.5 s off
    outBuf[i] = beepOn ? (int16_t)(8000 * sin(2 * PI * 440.0 * sampleIdx / SAMPLE_RATE)) : 0;
  }
  client.write((const uint8_t *)outBuf, sizeof(outBuf));
}
#else
void loop() {
  if (!client.connected()) {
    Serial.printf("Connecting to %s:%u\n", RECEIVER_IP, RECEIVER_PORT);
    if (!client.connect(RECEIVER_IP, RECEIVER_PORT)) { delay(1000); return; }
    client.setNoDelay(true);
    Serial.println("Streaming");
  }

  int32_t w = I2S.read();
  outBuf[outLen++] = (MIC_SLOT == 0) ? (int16_t)(w >> 16) : (int16_t)(w & 0xffff);
  if (outLen == sizeof(outBuf) / sizeof(outBuf[0])) {
    client.write((const uint8_t *)outBuf, sizeof(outBuf));
    outLen = 0;
  }
}
#endif
