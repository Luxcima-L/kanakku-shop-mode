/*
  Kanakku device firmware v1. One sketch for both builds:
    - Main build : ESP32 DevKit        (board "ESP32 Dev Module")
    - Pendant    : Seeed XIAO ESP32C3  (board "XIAO_ESP32C3")
  Tools menu: Partition Scheme = "Huge APP (3MB No OTA)".
  Libraries: NimBLE-Arduino 2.x, ArduinoJson 7.x.

  What it does:
    1. Listens on the INMP441 mic (16 kHz, 16-bit mono PCM).
    2. Joins whichever of up to 5 saved Wi-Fi networks is in range.
    3. Uploads 15 s audio chunks by HTTP(S) POST to the server URL, with device id, name and battery.
    4. Bluetooth LE: the app reads status and sends commands (add Wi-Fi, rename, set server...).
       Bluetooth and Wi-Fi share one radio, so Bluetooth is on only: for 45 s after power-on,
       while there is no Wi-Fi, or every other 30 s while the server is unreachable. Uploads pause
       while Bluetooth is on. To change settings on a working device: power-cycle it, connect within 45 s.
       The same JSON commands also work over USB serial (115200), one per line.
  The contract with the app is in ../PROTOCOL.md.

  LEDs (traffic light):
    Yellow = working on it   slow blink: joining Wi-Fi, steady: reaching the server
    Green  = listening       dim while recording, bright when it hears a voice,
                             short blip every 3 s: ready but not picked in Shop Mode (no audio sent)
    Red    = needs you       steady: no Wi-Fi for 20 s+ / no server for 45 s+, fast blink: mic not found,
                             short blip every 4 s: battery under 15%
    Yellow fast flicker for 2 s = a phone connected over Bluetooth.
*/
#include <WiFi.h>
#include <WiFiMulti.h>
#include <WiFiClientSecure.h>
#include <WiFiUdp.h>
#include <Preferences.h>
#include <ESP_I2S.h>
#include <NimBLEDevice.h>
#include <ArduinoJson.h>
#include <freertos/stream_buffer.h>

#define FW_VERSION "1.0.0"
#ifndef ENABLE_BLE
#define ENABLE_BLE 1
#endif

// ---------------- pins per board ----------------
#if CONFIG_IDF_TARGET_ESP32C3
static const char *BOARD = "xiao-esp32c3";
static const int PIN_SCK = 3, PIN_WS = 4, PIN_SD = 5;          // D1 D2 D3
static const int PIN_GREEN = 6, PIN_RED = 7, PIN_YELLOW = 10;  // D4 D5 D10
static const int PIN_BAT = 2;      // A0 (D0): BAT+ -> 100k -> A0 -> 100k -> GND
static const int PIN_ONBOARD = -1; // XIAO has no user LED
static const char *DEFAULT_NAME = "Pendant";
static const size_t RING_BYTES = 24 * 1024;  // ~0.75 s of audio: leaves room for HTTPS (TLS needs ~32 KB in one block)
#else
static const char *BOARD = "esp32-devkit";
static const int PIN_SCK = 14, PIN_WS = 15, PIN_SD = 32;
static const int PIN_GREEN = 25, PIN_RED = 26, PIN_YELLOW = 27;
static const int PIN_BAT = -1;     // set to 34 if a 100k/100k divider from the LiPo is fitted
static const int PIN_ONBOARD = 2;
static const char *DEFAULT_NAME = "Main";
static const size_t RING_BYTES = 24 * 1024;  // ~0.75 s of audio: leaves room for HTTPS (TLS needs ~32 KB in one block)
#endif

// ---------------- defaults (changeable from the app) ----------------
#if __has_include("secrets.h")
#include "secrets.h"  // your Wi-Fi name and password; not committed (copy secrets.example.h)
#endif
#ifndef WIFI_SSID_STR
#define WIFI_SSID_STR ""
#define WIFI_PASS_STR ""
#endif
// First-boot Wi-Fi (more networks are added from the app over Bluetooth).
static const char *SEED_SSID = WIFI_SSID_STR, *SEED_PASS = WIFI_PASS_STR;
static const char *DEFAULT_SERVER = "http://192.168.1.5:5080/api/device/audio";
static const char *DEFAULT_KEY = "kanakku-dev";

static const uint32_t SAMPLE_RATE = 16000, CHUNK_SECONDS = 15;
static const uint32_t CHUNK_BYTES = SAMPLE_RATE * 2 * CHUNK_SECONDS;
static const int MAX_NETS = 5;
static const uint8_t GREEN_DIM = 25, GREEN_BRIGHT = 255;
static const uint32_t VOICE_RMS = 900;
// Live tap (dev only): when the server URL is plain http:// (the laptop), also stream raw audio
// over UDP to the same host on this port, for a realtime waveform. Off for https (her Vercel server).
static const uint16_t LIVE_UDP_PORT = 5081;

#define SVC_UUID    "4b414e4b-4b55-4000-8000-000000000001"
#define STATUS_UUID "4b414e4b-4b55-4000-8000-000000000002"
#define CMD_UUID    "4b414e4b-4b55-4000-8000-000000000003"
#define AUDIO_UUID  "4b414e4b-4b55-4000-8000-000000000004"  // reserved: audio over BLE (v2)

// ---------------- state ----------------
struct Net { String ssid, pass; };
static Net nets[MAX_NETS];
static int netCount = 0;
static String devName, serverUrl, deviceKey, deviceId;
static Preferences prefs;
static SemaphoreHandle_t cfgMutex;
static QueueHandle_t cmdQueue;
static const size_t CMD_MAX = 384;

static I2SClass i2s;
static StreamBufferHandle_t ring;
static StreamBufferHandle_t liveRing;  // small copy for the UDP live tap
static WiFiMulti *multi = nullptr;

static volatile uint32_t lastVoice = 0, droppedBytes = 0;
static volatile bool micOk = true;
static volatile bool serverOk = false;
static volatile bool listenOn = false;   // server says Shop Mode picked this device (X-Listen: 1); otherwise only check in
static const uint32_t IDLE_CHECK_MS = 10000;
static volatile int lastHttp = 0;
static volatile uint32_t chunksOk = 0, chunksFail = 0;
static volatile uint32_t serverFailSince = 0, wifiDownSince = 0;
static volatile int batMv = -1, batPct = -1;
static volatile bool bleConnected = false;
static volatile uint32_t bleFlashUntil = 0;
static volatile bool netsChanged = false;
static volatile bool scanPending = false;
static NimBLECharacteristic *statusChar = nullptr;
static bool bleAdvertising = false;
static bool bleInited = false;
static const uint32_t BLE_BOOT_WINDOW_MS = 45000;   // Bluetooth setup window after power-on
static const uint32_t BLE_RETRY_MS = 30000;         // server failing: alternate 30 s Bluetooth / 30 s upload retry
static bool uploadsAllowed() { return !bleInited; }

// ---------------- helpers ----------------
static void setGreen(uint8_t level) {
  ledcWrite(PIN_GREEN, level);
  if (PIN_ONBOARD >= 0) digitalWrite(PIN_ONBOARD, level > 0);
}

static int pctFromMv(int mv) {
  static const int mvT[] = {3300, 3400, 3500, 3600, 3700, 3800, 3900, 4000, 4100, 4200};
  static const int pcT[] = {0, 5, 10, 20, 35, 50, 65, 80, 90, 100};
  if (mv <= mvT[0]) return 0;
  if (mv >= mvT[9]) return 100;
  for (int i = 1; i < 10; i++)
    if (mv < mvT[i]) return pcT[i - 1] + (pcT[i] - pcT[i - 1]) * (mv - mvT[i - 1]) / (mvT[i] - mvT[i - 1]);
  return 100;
}

static void readBattery() {
  if (PIN_BAT < 0) { batMv = -1; batPct = -1; return; }
  uint32_t s = 0;
  for (int i = 0; i < 16; i++) s += analogReadMilliVolts(PIN_BAT);
  int mv = (int)(s / 16) * 2;  // divider halves it
  if (mv < 2500) { batMv = -1; batPct = -1; return; }  // no divider / no battery
  batMv = mv; batPct = pctFromMv(mv);
}

static void saveNets() {
  prefs.putInt("n", netCount);
  for (int i = 0; i < MAX_NETS; i++) {
    prefs.putString(("s" + String(i)).c_str(), i < netCount ? nets[i].ssid : "");
    prefs.putString(("p" + String(i)).c_str(), i < netCount ? nets[i].pass : "");
  }
}

static void loadConfig() {
  prefs.begin("kanakku", false);
  devName = prefs.getString("name", DEFAULT_NAME);
  serverUrl = prefs.getString("srv", DEFAULT_SERVER);
  deviceKey = prefs.getString("key", DEFAULT_KEY);
  netCount = prefs.getInt("n", -1);
  if (netCount < 0) {
    netCount = SEED_SSID[0] ? 1 : 0;
    if (netCount) { nets[0].ssid = SEED_SSID; nets[0].pass = SEED_PASS; }
    saveNets();
  } else {
    if (netCount > MAX_NETS) netCount = MAX_NETS;
    for (int i = 0; i < netCount; i++) {
      nets[i].ssid = prefs.getString(("s" + String(i)).c_str(), "");
      nets[i].pass = prefs.getString(("p" + String(i)).c_str(), "");
    }
  }
  uint64_t mac = ESP.getEfuseMac();
  char id[16];
  snprintf(id, sizeof(id), "kn-%02x%02x%02x", (uint8_t)(mac >> 24), (uint8_t)(mac >> 32), (uint8_t)(mac >> 40));
  deviceId = id;
}

static void rebuildMulti() {
  delete multi;
  multi = new WiFiMulti();
  for (int i = 0; i < netCount; i++) multi->addAP(nets[i].ssid.c_str(), nets[i].pass.c_str());
}

// ---------------- status / replies ----------------
static String statusJson() {
  JsonDocument d;
  d["t"] = "status";
  d["id"] = deviceId;
  xSemaphoreTake(cfgMutex, portMAX_DELAY);
  d["name"] = devName;
  d["server"]["url"] = serverUrl;
  xSemaphoreGive(cfgMutex);
  d["fw"] = FW_VERSION;
  d["board"] = BOARD;
  d["bat"]["pct"] = batPct;
  d["bat"]["mv"] = batMv;
  d["mic"] = (bool)micOk;
  bool up = WiFi.status() == WL_CONNECTED;
  d["wifi"]["ok"] = up;
  if (up) { d["wifi"]["ssid"] = WiFi.SSID(); d["wifi"]["ip"] = WiFi.localIP().toString(); d["wifi"]["rssi"] = WiFi.RSSI(); }
  JsonArray a = d["nets"].to<JsonArray>();
  for (int i = 0; i < netCount; i++) a.add(nets[i].ssid);
  d["server"]["ok"] = (bool)serverOk;
  d["server"]["http"] = (int)lastHttp;
  d["server"]["sent"] = (uint32_t)chunksOk;
  d["server"]["failed"] = (uint32_t)chunksFail;
  d["ble"] = bleConnected ? "connected" : (bleInited ? "on" : "off");
  d["up"] = millis() / 1000;
  String s; serializeJson(d, s);
  return s;
}

static void emit(const String &s) {
  Serial.println(s);
  if (bleConnected && statusChar) { statusChar->setValue(s); statusChar->notify(); }
}

static void ack(const char *cmd, bool ok, const char *msg) {
  JsonDocument d;
  d["t"] = "ack"; d["cmd"] = cmd; d["ok"] = ok; d["msg"] = msg;
  String s; serializeJson(d, s);
  emit(s);
}

// ---------------- commands (from BLE or serial) ----------------
static void handleCommand(const char *text) {
  JsonDocument d;
  if (deserializeJson(d, text)) { ack("?", false, "bad json"); return; }
  String cmd = d["cmd"] | "";
  if (cmd == "status") {
    emit(statusJson());
  } else if (cmd == "add_wifi") {
    String ssid = d["ssid"] | "", pass = d["pass"] | "";
    if (!ssid.length() || ssid.length() > 32 || pass.length() > 63) { ack("add_wifi", false, "ssid 1-32 chars, pass max 63"); return; }
    int at = -1;
    for (int i = 0; i < netCount; i++) if (nets[i].ssid == ssid) at = i;
    if (at < 0) {
      if (netCount == MAX_NETS) { for (int i = 1; i < MAX_NETS; i++) nets[i - 1] = nets[i]; netCount--; }  // drop oldest
      at = netCount++;
    }
    nets[at].ssid = ssid; nets[at].pass = pass;
    saveNets(); netsChanged = true;
    ack("add_wifi", true, "saved");
  } else if (cmd == "remove_wifi") {
    String ssid = d["ssid"] | "";
    int at = -1;
    for (int i = 0; i < netCount; i++) if (nets[i].ssid == ssid) at = i;
    if (at < 0) { ack("remove_wifi", false, "not found"); return; }
    for (int i = at + 1; i < netCount; i++) nets[i - 1] = nets[i];
    netCount--;
    saveNets(); netsChanged = true;
    ack("remove_wifi", true, "removed");
  } else if (cmd == "set_name") {
    String name = d["name"] | "";
    name.trim();
    if (!name.length() || name.length() > 20) { ack("set_name", false, "name 1-20 chars"); return; }
    for (char c : name) if (c < 32 || c > 126) { ack("set_name", false, "plain letters/numbers only"); return; }
    xSemaphoreTake(cfgMutex, portMAX_DELAY); devName = name; xSemaphoreGive(cfgMutex);
    prefs.putString("name", name);
    ack("set_name", true, "saved; Bluetooth name updates after reboot");
  } else if (cmd == "set_server") {
    String url = d["url"] | "", key = d["key"] | "";
    if (!url.startsWith("http://") && !url.startsWith("https://")) { ack("set_server", false, "url must start with http:// or https://"); return; }
    xSemaphoreTake(cfgMutex, portMAX_DELAY);
    serverUrl = url; if (key.length()) deviceKey = key;
    xSemaphoreGive(cfgMutex);
    prefs.putString("srv", url);
    if (key.length()) prefs.putString("key", key);
    ack("set_server", true, "saved");
  } else if (cmd == "scan") {
    WiFi.scanNetworks(true);
    scanPending = true;
    ack("scan", true, "scanning");
  } else if (cmd == "reboot") {
    ack("reboot", true, "rebooting");
    delay(300);
    ESP.restart();
  } else {
    ack(cmd.c_str(), false, "unknown command");
  }
}

static void pushCommand(const char *s, size_t n) {
  char buf[CMD_MAX] = {0};
  memcpy(buf, s, n < CMD_MAX - 1 ? n : CMD_MAX - 1);
  xQueueSend(cmdQueue, buf, 0);
}

// ---------------- BLE ----------------
class ServerCB : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *, NimBLEConnInfo &) override { bleConnected = true; bleFlashUntil = millis() + 2000; }
  void onDisconnect(NimBLEServer *, NimBLEConnInfo &, int) override { bleConnected = false; bleAdvertising = false; }  // loop() decides
};
class CmdCB : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *c, NimBLEConnInfo &) override {
    std::string v = c->getValue();
    pushCommand(v.data(), v.size());
  }
};
class StatusCB : public NimBLECharacteristicCallbacks {
  void onRead(NimBLECharacteristic *c, NimBLEConnInfo &) override { c->setValue(statusJson()); }
};

static void startBle() {
  String advName = "Kanakku-" + devName;
  NimBLEDevice::init(advName.c_str());
  NimBLEDevice::setMTU(517);
  NimBLEServer *srv = NimBLEDevice::createServer();
  srv->setCallbacks(new ServerCB());
  srv->advertiseOnDisconnect(false);
  NimBLEService *svc = srv->createService(SVC_UUID);
  statusChar = svc->createCharacteristic(STATUS_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  statusChar->setCallbacks(new StatusCB());
  NimBLECharacteristic *cmdChar = svc->createCharacteristic(CMD_UUID, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR);
  cmdChar->setCallbacks(new CmdCB());
  svc->createCharacteristic(AUDIO_UUID, NIMBLE_PROPERTY::NOTIFY);
  svc->start();
  NimBLEAdvertising *adv = NimBLEDevice::getAdvertising();
  adv->addServiceUUID(SVC_UUID);
  NimBLEAdvertisementData sr;
  sr.setName(advName.c_str());
  adv->setScanResponseData(sr);
  adv->enableScanResponse(true);
  adv->setMinInterval(1600);  // 1 s advertising (units of 0.625 ms): leaves the radio to Wi-Fi
  adv->setMaxInterval(2000);
  adv->start();
  bleAdvertising = true;
  bleInited = true;
}

// Bluetooth and Wi-Fi share one radio; running both made uploads stall and the board reset.
// So Bluetooth is on only when it is useful: setup window after boot, trouble, or a phone connected.
static void manageBle(uint32_t now) {
  if (bleConnected) return;
  bool want;
  if (now < BLE_BOOT_WINDOW_MS) want = true;                      // setup window
  else if (WiFi.status() != WL_CONNECTED) want = true;            // no Wi-Fi: let the phone fix it
  else if (serverFailSince && now - serverFailSince > BLE_RETRY_MS)
    want = ((now - serverFailSince) / BLE_RETRY_MS) % 2 == 1;     // server trouble: alternate
  else want = false;
  // Full shutdown, not just "stop advertising": with the Bluetooth controller merely idle,
  // Wi-Fi uploads still broke on the ESP32. deinit() hands the radio fully back to Wi-Fi.
  if (want && !bleInited) startBle();
  else if (want && !bleAdvertising) { NimBLEDevice::startAdvertising(); bleAdvertising = true; }
  if (!want && bleInited) { statusChar = nullptr; NimBLEDevice::deinit(true); bleInited = false; bleAdvertising = false; }
}

// ---------------- audio task: mic -> ring buffer ----------------
static void audioTask(void *) {
  static int32_t raw[256];
  static int16_t pcm[256];
  uint32_t stuckBlocks = 0;
  for (;;) {
    size_t n = i2s.readBytes((char *)raw, sizeof(raw)) / sizeof(int32_t);
    if (!n) { vTaskDelay(1); continue; }
    uint64_t sq = 0;
    bool stuck = true;
    for (size_t i = 0; i < n; i++) {
      pcm[i] = (int16_t)(raw[i] >> 14);  // 24-bit left-aligned -> 16-bit, ~4x gain
      sq += (int64_t)pcm[i] * pcm[i];
      if (raw[i] != raw[0]) stuck = false;
    }
    stuckBlocks = stuck ? stuckBlocks + 1 : 0;
    micOk = stuckBlocks < 60;  // ~1 s of identical samples = mic missing
    if (sqrt((double)sq / n) > VOICE_RMS) lastVoice = millis();
    size_t w = xStreamBufferSend(ring, pcm, n * sizeof(int16_t), 0);
    if (w < n * sizeof(int16_t)) droppedBytes += n * sizeof(int16_t) - w;
    xStreamBufferSend(liveRing, pcm, n * sizeof(int16_t), 0);  // lossy is fine here
  }
}

static bool uploadsAllowed();
static bool parseUrl(const String &url, bool &tls, String &host, uint16_t &port, String &path);

// ---------------- live tap: UDP packets of 512 samples (32 ms) to the laptop ----------------
// Packet: 12 bytes device id (zero-padded) + int16 little-endian PCM.
static void liveTask(void *) {
  static uint8_t pkt[12 + 1024];
  WiFiUDP udp;
  IPAddress dest; String destFor;
  uint32_t lastResolve = 0;
  memset(pkt, 0, 12);
  memcpy(pkt, deviceId.c_str(), min((size_t)12, (size_t)deviceId.length()));
  for (;;) {
    size_t got = 0;
    while (got < 1024) {
      size_t r = xStreamBufferReceive(liveRing, pkt + 12 + got, 1024 - got, pdMS_TO_TICKS(200));
      if (!r) break;
      got += r;
    }
    if (got < 1024) continue;
    if (WiFi.status() != WL_CONNECTED || !uploadsAllowed()) continue;
    uint32_t now = millis();
    if (now - lastResolve > 5000) {
      lastResolve = now;
      xSemaphoreTake(cfgMutex, portMAX_DELAY);
      String url = serverUrl;
      xSemaphoreGive(cfgMutex);
      bool tls; String host, path; uint16_t port;
      if (url != destFor) {
        destFor = url; dest = IPAddress();
        if (parseUrl(url, tls, host, port, path) && !tls) dest.fromString(host);
      }
    }
    if (dest == IPAddress()) continue;
    if (udp.beginPacket(dest, LIVE_UDP_PORT)) { udp.write(pkt, sizeof(pkt)); udp.endPacket(); }
  }
}

// ---------------- upload task: ring buffer -> HTTP(S) POST ----------------
static bool parseUrl(const String &url, bool &tls, String &host, uint16_t &port, String &path) {
  int p;
  if (url.startsWith("https://")) { tls = true; p = 8; port = 443; }
  else if (url.startsWith("http://")) { tls = false; p = 7; port = 80; }
  else return false;
  int slash = url.indexOf('/', p);
  String hp = slash < 0 ? url.substring(p) : url.substring(p, slash);
  path = slash < 0 ? "/" : url.substring(slash);
  int colon = hp.indexOf(':');
  if (colon >= 0) { host = hp.substring(0, colon); port = hp.substring(colon + 1).toInt(); }
  else host = hp;
  return host.length() > 0;
}

static bool readLine(NetworkClient &c, String &out, uint32_t deadline) {
  out = "";
  while ((int32_t)(deadline - millis()) > 0) {
    while (c.available()) {
      char ch = c.read();
      if (ch == '\n') { out.trim(); return true; }
      if (out.length() < 300) out += ch;
    }
    if (!c.connected()) return false;
    vTaskDelay(2);
  }
  return false;
}

// Returns HTTP status (or -1). Leaves the connection open for reuse when it can.
static int readResponse(NetworkClient &c) {
  uint32_t dl = millis() + 20000;
  String l;
  if (!readLine(c, l, dl) || l.length() < 12) { c.stop(); return -1; }
  int code = l.substring(9, 12).toInt();
  int len = -1, listen = -1;
  bool close = false;
  while (readLine(c, l, dl) && l.length()) {
    String lo = l; lo.toLowerCase();
    if (lo.startsWith("content-length:")) len = lo.substring(15).toInt();
    else if (lo.startsWith("x-listen:")) { lo.trim(); listen = lo.endsWith("1") ? 1 : 0; }
    else if (lo.startsWith("connection:") && lo.indexOf("close") > 0) close = true;
    else if (lo.startsWith("transfer-encoding:")) close = true;  // don't parse chunked bodies; reconnect instead
  }
  if (len < 0) close = true;
  while (len > 0 && (int32_t)(dl - millis()) > 0) {
    if (c.available()) { c.read(); len--; }
    else if (!c.connected()) break;
    else vTaskDelay(2);
  }
  if (close) c.stop();
  if (code >= 200 && code < 300) listenOn = listen != 0;   // no header (laptop test server): always stream
  return code;
}

static void uploadTask(void *) {
  static uint8_t buf[1024];
  NetworkClient plain;
  NetworkClientSecure secure;
  secure.setInsecure();  // hackathon: skip certificate checks
  uint32_t seq = 0;
  for (;;) {
    if (WiFi.status() != WL_CONNECTED) { serverOk = false; vTaskDelay(pdMS_TO_TICKS(500)); continue; }
#if ENABLE_BLE
    if (!uploadsAllowed()) {  // Bluetooth is on: pause uploads (one shared radio)
      if (plain.connected()) plain.stop();
      if (secure.connected()) secure.stop();
      serverOk = false;
      vTaskDelay(pdMS_TO_TICKS(300));
      continue;
    }
#endif
    xSemaphoreTake(cfgMutex, portMAX_DELAY);
    String url = serverUrl, key = deviceKey, name = devName;
    xSemaphoreGive(cfgMutex);
    bool tls; String host, path; uint16_t port;
    if (!parseUrl(url, tls, host, port, path)) { serverOk = false; vTaskDelay(pdMS_TO_TICKS(2000)); continue; }
    NetworkClient &c = tls ? (NetworkClient &)secure : plain;
    NetworkClient &other = tls ? plain : (NetworkClient &)secure;
    if (other.connected()) other.stop();  // server switched between http and https
    if (!c.connected()) {
      c.stop();
      if (!c.connect(host.c_str(), port)) {
        char err[96] = "";
        if (tls) secure.lastError(err, sizeof(err));
        Serial.printf("{\"t\":\"connect_failed\",\"tls\":%d,\"host\":\"%s\",\"heap\":%u,\"maxblk\":%u,\"err\":\"%s\"}\n",
                      tls, host.c_str(), (unsigned)ESP.getFreeHeap(), (unsigned)ESP.getMaxAllocHeap(), err);
        chunksFail++; serverOk = false;
        if (!serverFailSince) serverFailSince = millis();
        vTaskDelay(pdMS_TO_TICKS(2000));
        continue;
      }
      xStreamBufferReset(ring);  // start fresh audio on a new connection
      droppedBytes = 0;
    }
    if (!listenOn) {   // nobody wants this device's audio: empty check-in, drop the audio, wait
      c.printf("POST %s HTTP/1.1\r\nHost: %s\r\nContent-Length: 0\r\nX-Device-Id: %s\r\nX-Device-Name: %s\r\nX-Device-Key: %s\r\n"
               "X-Board: %s\r\nX-Fw: %s\r\nX-Chunk-Seq: %u\r\nX-Battery-Pct: %d\r\nX-Battery-Mv: %d\r\nX-Rssi: %d\r\nConnection: keep-alive\r\n\r\n",
               path.c_str(), host.c_str(), deviceId.c_str(), name.c_str(), key.c_str(), BOARD, FW_VERSION,
               (unsigned)seq, (int)batPct, (int)batMv, (int)WiFi.RSSI());
      int code = readResponse(c);
      lastHttp = code;
      if (code >= 200 && code < 300) { serverOk = true; serverFailSince = 0; }
      else { chunksFail++; serverOk = false; c.stop(); if (!serverFailSince) serverFailSince = millis(); }
      for (uint32_t t0 = millis(); !listenOn && millis() - t0 < (serverOk ? IDLE_CHECK_MS : 2000); ) {
        xStreamBufferReset(ring); droppedBytes = 0; vTaskDelay(pdMS_TO_TICKS(200));
        if (!uploadsAllowed() || WiFi.status() != WL_CONNECTED) break;
      }
      if (listenOn) { xStreamBufferReset(ring); droppedBytes = 0; }   // start the first piece with fresh audio
      continue;
    }
    uint32_t dropped = droppedBytes; droppedBytes = 0;
    c.printf("POST %s HTTP/1.1\r\nHost: %s\r\nContent-Type: application/octet-stream\r\nContent-Length: %u\r\n"
             "X-Device-Id: %s\r\nX-Device-Name: %s\r\nX-Device-Key: %s\r\nX-Board: %s\r\nX-Fw: %s\r\n"
             "X-Sample-Rate: %u\r\nX-Bits: 16\r\nX-Channels: 1\r\nX-Chunk-Seq: %u\r\n"
             "X-Battery-Pct: %d\r\nX-Battery-Mv: %d\r\nX-Rssi: %d\r\nX-Dropped-Bytes: %u\r\nConnection: keep-alive\r\n\r\n",
             path.c_str(), host.c_str(), (unsigned)CHUNK_BYTES, deviceId.c_str(), name.c_str(), key.c_str(), BOARD, FW_VERSION,
             (unsigned)SAMPLE_RATE, (unsigned)seq, (int)batPct, (int)batMv, (int)WiFi.RSSI(), (unsigned)dropped);
    uint32_t sent = 0, lastData = millis();
    bool ok = true;
    while (sent < CHUNK_BYTES) {
      size_t want = CHUNK_BYTES - sent < sizeof(buf) ? CHUNK_BYTES - sent : sizeof(buf);
      size_t got = xStreamBufferReceive(ring, buf, want, pdMS_TO_TICKS(500));
      if (!got) {
        if (millis() - lastData > 3000) { ok = false; break; }  // mic stalled
        continue;
      }
      lastData = millis();
      if (c.write(buf, got) != got) { ok = false; break; }
      sent += got;
    }
    int code = ok ? readResponse(c) : -1;
    lastHttp = code;
    if (ok && code >= 200 && code < 300) {
      chunksOk++; seq++; serverOk = true; serverFailSince = 0;
    } else {
      chunksFail++; serverOk = false; c.stop();
      if (!serverFailSince) serverFailSince = millis();
      Serial.printf("{\"t\":\"upload_failed\",\"http\":%d,\"sent\":%u}\n", code, (unsigned)sent);
      vTaskDelay(pdMS_TO_TICKS(1000));
    }
  }
}

// ---------------- LED task ----------------
static void ledTask(void *) {
  for (;;) {
    uint32_t now = millis();
    bool slow = (now / 400) % 2, fast = (now / 100) % 2;
    bool wifiUp = WiFi.status() == WL_CONNECTED;
    uint8_t g = 0; bool y = false, r = false;
    if (!micOk) r = fast;
    else if (!wifiUp) { y = slow; r = wifiDownSince && now - wifiDownSince > 20000; }
    else if (!serverOk) { y = true; r = serverFailSince && now - serverFailSince > 45000; }   // one retry takes ~20 s (a whole 15 s chunk): stay yellow for it
    else if (!listenOn) g = now % 3000 < 120 ? GREEN_DIM : 0;   // ready, not picked in Shop Mode: short green blip
    else g = now - lastVoice < 400 ? GREEN_BRIGHT : GREEN_DIM;
    if (batPct >= 0 && batPct < 15 && now % 4000 < 150) r = true;
    if ((int32_t)(bleFlashUntil - now) > 0) y = fast;
    setGreen(g); digitalWrite(PIN_YELLOW, y); digitalWrite(PIN_RED, r);
    vTaskDelay(pdMS_TO_TICKS(20));
  }
}

// ---------------- setup / loop ----------------
void setup() {
  Serial.begin(115200);
  pinMode(PIN_RED, OUTPUT); pinMode(PIN_YELLOW, OUTPUT);
  if (PIN_ONBOARD >= 0) pinMode(PIN_ONBOARD, OUTPUT);
  ledcAttach(PIN_GREEN, 5000, 8);
  if (PIN_BAT >= 0) analogSetPinAttenuation(PIN_BAT, ADC_11db);

  cfgMutex = xSemaphoreCreateMutex();
  cmdQueue = xQueueCreate(4, CMD_MAX);
  ring = xStreamBufferCreate(RING_BYTES, 1);
  liveRing = xStreamBufferCreate(2048, 1);
  loadConfig();
  readBattery();

  i2s.setPins(PIN_SCK, PIN_WS, -1, PIN_SD);
  if (!i2s.begin(I2S_MODE_STD, SAMPLE_RATE, I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT)) {
    Serial.println("{\"t\":\"error\",\"msg\":\"I2S init failed\"}");
    micOk = false;
  }

  WiFi.mode(WIFI_STA);  // keep modem sleep on: required when Wi-Fi and Bluetooth run together
  rebuildMulti();
  wifiDownSince = millis();
#if ENABLE_BLE
  startBle();
#endif

  xTaskCreate(ledTask, "led", 2048, nullptr, 1, nullptr);
  xTaskCreate(audioTask, "audio", 4096, nullptr, 5, nullptr);
  xTaskCreate(uploadTask, "upload", 8192, nullptr, 3, nullptr);
  xTaskCreate(liveTask, "live", 3072, nullptr, 2, nullptr);
  Serial.printf("{\"t\":\"boot\",\"id\":\"%s\",\"name\":\"%s\",\"board\":\"%s\",\"fw\":\"%s\"}\n",
                deviceId.c_str(), devName.c_str(), BOARD, FW_VERSION);
}

void loop() {
  static uint32_t lastWifiTry = 0, lastStatus = 0, lastBat = 0, lastSerialStatus = 0;
  static String serialLine;
  uint32_t now = millis();

  // commands from BLE
  char cmd[CMD_MAX];
  while (xQueueReceive(cmdQueue, cmd, 0)) handleCommand(cmd);
  // commands from USB serial
  while (Serial.available()) {
    char ch = Serial.read();
    if (ch == '\n' || ch == '\r') { if (serialLine.length()) handleCommand(serialLine.c_str()); serialLine = ""; }
    else if (serialLine.length() < CMD_MAX) serialLine += ch;
  }

  if (netsChanged) { netsChanged = false; rebuildMulti(); WiFi.disconnect(); wifiDownSince = now; lastWifiTry = 0; }
  if (WiFi.status() != WL_CONNECTED) {
    if (!wifiDownSince) wifiDownSince = now;
    if (netCount && now - lastWifiTry > 4000) {
      multi->run(3000);  // tries the strongest known network in range
      lastWifiTry = millis();
      if (WiFi.status() == WL_CONNECTED) { wifiDownSince = 0; emit(statusJson()); }
    }
  } else wifiDownSince = 0;

  if (scanPending) {
    int n = WiFi.scanComplete();
    if (n >= 0) {
      // one message per network: a whole list would not fit in one Bluetooth notification
      int shown = n < 10 ? n : 10;
      for (int i = 0; i < shown; i++) {
        JsonDocument d;
        d["t"] = "scan_item"; d["ssid"] = WiFi.SSID(i); d["rssi"] = WiFi.RSSI(i); d["open"] = WiFi.encryptionType(i) == WIFI_AUTH_OPEN;
        String s; serializeJson(d, s); emit(s);
        delay(15);
      }
      WiFi.scanDelete(); scanPending = false;
      String done = "{\"t\":\"scan_done\",\"count\":" + String(shown) + "}";
      emit(done);
    } else if (n == WIFI_SCAN_FAILED) { scanPending = false; ack("scan", false, "scan failed"); }
  }

#if ENABLE_BLE
  manageBle(now);
#endif
  if (now - lastBat > 10000) { lastBat = now; readBattery(); }
  if (bleConnected && now - lastStatus > 3000) { lastStatus = now; emit(statusJson()); }
  else if (!bleConnected && now - lastSerialStatus > 15000) { lastSerialStatus = now; Serial.println(statusJson()); }
  delay(20);
}
