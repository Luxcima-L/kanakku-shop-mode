/* ESP32 board self-test: no wiring needed.
   Blinks the blue LED (GPIO2), prints chip info, scans and joins Wi-Fi. */
#include <WiFi.h>
#if __has_include("secrets.h")
#include "secrets.h"  // your Wi-Fi name and password; not committed (copy secrets.example.h)
#endif
#ifndef WIFI_SSID_STR
#define WIFI_SSID_STR ""
#define WIFI_PASS_STR ""
#endif
const char *WIFI_SSID = WIFI_SSID_STR;
const char *WIFI_PASS = WIFI_PASS_STR;
void setup() {
  Serial.begin(115200); delay(500);
  pinMode(2, OUTPUT);
  Serial.printf("\nSELFTEST chip %s rev %d, %d cores, %u MHz, flash %u MB, free heap %u\n",
    ESP.getChipModel(), ESP.getChipRevision(), ESP.getChipCores(), ESP.getCpuFreqMHz(),
    ESP.getFlashChipSize() / 1048576, ESP.getFreeHeap());
  int n = WiFi.scanNetworks();
  Serial.printf("SELFTEST wifi networks seen: %d\n", n);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  uint32_t t = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t < 15000) { delay(250); digitalWrite(2, !digitalRead(2)); }
  if (WiFi.status() == WL_CONNECTED) Serial.printf("SELFTEST wifi OK ip %s rssi %d\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
  else Serial.println("SELFTEST wifi FAILED");
}
void loop() { digitalWrite(2, !digitalRead(2)); Serial.println("SELFTEST alive"); delay(1000); }
