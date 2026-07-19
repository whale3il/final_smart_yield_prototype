# NodeMCU Setup — connecting real sensors to the dashboard

This turns the dashboard from a simulation into a real IoT system: a NodeMCU
(ESP8266) reads physical sensors and pushes readings to `/api/readings`,
which the dashboard then displays live (see `docs/REDIS_SETUP.md` first —
this won't work until that's set up).

## What you need

### Hardware
| Part | Purpose | Notes |
|---|---|---|
| NodeMCU ESP8266 (or ESP32) | WiFi microcontroller | ESP32 works too, code needs `WiFi.h` instead of `ESP8266WiFi.h` |
| DS18B20 | Temperature sensor | Waterproof probe version is best for soil use |
| Capacitive soil moisture sensor | Soil moisture | Capacitive (not resistive) — resistive probes corrode within weeks in soil |
| Analog pH sensor module (e.g. PH-4502C) | Soil/solution pH | Needs calibration with pH 4/7/10 buffer solution before first use |
| DHT22 | Air temperature + humidity | Optional, only if you want ambient readings alongside soil temp |
| Breadboard + jumper wires | Wiring | — |
| 5V USB power supply | Power | A phone charger + micro-USB cable works fine |

### N-P-K sensor (optional)
A real soil NPK sensor (RS485 type, e.g. JXCT) exists but costs significantly
more than the other sensors combined. **You don't need one to make this
system work end-to-end.** The dashboard already has a **Manual Input** mode
with Low/Medium/High presets for N-P-K, calibrated to each crop's actual
agronomic optimum — use that until/unless you add a real NPK probe. Nothing
about the live-sensor integration below requires NPK hardware.

### Software
- Arduino IDE (https://www.arduino.cc/en/software)
- ESP8266 board package: File → Preferences → Additional Board Manager URLs → add
  `http://arduino.esp8266.com/stable/package_esp8266com_index.json`, then
  Tools → Board → Boards Manager → search "esp8266" → install
- Libraries (Tools → Manage Libraries): `ArduinoJson`, `OneWire`, `DallasTemperature` (for DS18B20)

## Wiring (typical pin layout, adjust to your board)

| Sensor | NodeMCU pin |
|---|---|
| DS18B20 data | D4 (GPIO2), with a 4.7kΩ pull-up resistor to 3.3V |
| Capacitive moisture (analog out) | A0 |
| pH sensor (analog out) | — needs an analog multiplexer or a second ADC board, since NodeMCU only has ONE analog pin (A0). Simplest fix: read moisture and pH on alternating loop cycles through the same A0 pin via a manual switch, or use an ESP32 instead (has multiple ADC pins) |
| DHT22 data | D2 |

**If you're just starting out:** wire up temperature and moisture first (both fit easily), leave pH on a manual reading you update by hand, and expand from there. The dashboard doesn't care which values come from real sensors vs. are hand-typed constants in your sketch — every field just needs *some* number in the JSON payload.

## The Arduino sketch

Create a new sketch in Arduino IDE, paste this in, and fill in your WiFi
credentials, your deployed site URL, and the `DEVICE_API_KEY` you set in
Vercel/Netlify's environment variables (see REDIS_SETUP.md Step 3).

```cpp
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <OneWire.h>
#include <DallasTemperature.h>

// ---- FILL THESE IN ----
const char* WIFI_SSID     = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* API_HOST      = "your-site.vercel.app";   // no https://, no trailing slash
const char* DEVICE_KEY    = "YOUR_DEVICE_API_KEY";     // must match Vercel/Netlify env var
const char* DEVICE_ID     = "default";                 // change only if running multiple devices
// ------------------------

#define ONE_WIRE_BUS D4      // DS18B20 data pin
#define MOISTURE_PIN A0      // capacitive moisture sensor analog pin

OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature tempSensor(&oneWire);

// Calibrate these two values against dry air and a cup of water for your
// specific capacitive sensor -- every unit reads slightly differently.
const int MOISTURE_DRY_RAW = 780;   // raw ADC reading in dry air
const int MOISTURE_WET_RAW = 320;   // raw ADC reading fully submerged in water

unsigned long lastSend = 0;
const unsigned long SEND_INTERVAL_MS = 10000; // send every 10 seconds

void setup() {
  Serial.begin(115200);
  tempSensor.begin();

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected! IP: " + WiFi.localIP().toString());
}

float readMoisturePercent() {
  int raw = analogRead(MOISTURE_PIN);
  float pct = 100.0 * (MOISTURE_DRY_RAW - raw) / (MOISTURE_DRY_RAW - MOISTURE_WET_RAW);
  if (pct < 0) pct = 0;
  if (pct > 100) pct = 100;
  return pct;
}

float readTemperature() {
  tempSensor.requestTemperatures();
  float t = tempSensor.getTempCByIndex(0);
  if (t == DEVICE_DISCONNECTED_C) return 25.0; // fallback if sensor not wired yet
  return t;
}

void sendReading() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi not connected, skipping send");
    return;
  }

  float temp     = readTemperature();
  float moisture = readMoisturePercent();

  // pH and N-P-K: replace these with real sensor reads once you have that
  // hardware. Until then, hardcode representative values here (or leave
  // N-P-K off the device entirely and set them from the dashboard's
  // Manual Input mode instead -- the API doesn't require every device to
  // report every field with real hardware).
  float humidity = 65.0;
  float ph       = 6.5;
  float nitrogen   = 130;
  float phosphorus = 80;
  float potassium  = 160;

  JsonDocument doc;
  doc["temp"] = temp;
  doc["humidity"] = humidity;
  doc["moisture"] = moisture;
  doc["ph"] = ph;
  doc["nitrogen"] = nitrogen;
  doc["phosphorus"] = phosphorus;
  doc["potassium"] = potassium;
  doc["deviceId"] = DEVICE_ID;

  String body;
  serializeJson(doc, body);

  WiFiClientSecure client;
  client.setInsecure(); // skip certificate validation -- fine for a hobby/student project;
                         // for production use, pin the certificate instead

  HTTPClient http;
  String url = "https://" + String(API_HOST) + "/api/readings";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_KEY);

  int httpCode = http.POST(body);
  Serial.printf("POST %s -> %d\n", url.c_str(), httpCode);
  if (httpCode > 0) {
    Serial.println(http.getString());
  }
  http.end();
}

void loop() {
  if (millis() - lastSend >= SEND_INTERVAL_MS) {
    lastSend = millis();
    sendReading();
  }
}
```

## Flashing the device

1. Plug the NodeMCU in via USB
2. Tools → Board → select your board (e.g. "NodeMCU 1.0 (ESP-12E Module)")
3. Tools → Port → select the port that appeared when you plugged it in
4. Click Upload
5. Open Tools → Serial Monitor (baud rate 115200) to watch it connect to
   WiFi and start sending readings

## Confirming it's live on the dashboard

Once the device is sending successfully (you'll see `POST ... -> 200` in the
Serial Monitor), open the site and go to any crop's predict page. In **Live
Sensor** mode, within about 6 seconds the status line should change from
*"No device connected yet — showing simulated demo values"* to *"Live
reading from your connected NodeMCU device"*, and the sensor cards will
start showing your real readings.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Serial Monitor shows `POST ... -> 401` | `DEVICE_KEY` in the sketch doesn't match `DEVICE_API_KEY` in your Vercel/Netlify env vars |
| Serial Monitor shows `POST ... -> 503` | Redis env vars aren't set on your deployment yet — see REDIS_SETUP.md |
| Serial Monitor shows `POST ... -> 400` | A field is missing or not a number — double check every value in the JSON is numeric, not a string |
| Dashboard never leaves "no device connected" | Check the device is actually reaching the internet (try `ping api.upstash.io`-equivalent by watching for a successful `-> 200`), or that `deviceId` in the sketch matches what the dashboard is polling for (defaults to `"default"` on both sides) |
| WiFi never connects | Double-check SSID/password; ESP8266 only supports 2.4GHz WiFi, not 5GHz |

## Extending this later

- **Real NPK sensor**: swap the hardcoded `nitrogen`/`phosphorus`/`potassium`
  values in `sendReading()` for real RS485 NPK probe reads (needs a
  MAX485 module between the NodeMCU and the probe — a separate wiring guide,
  since it uses UART rather than analog/digital pins).
- **Multiple devices**: give each NodeMCU a unique `DEVICE_ID` in its sketch,
  then the dashboard can be extended to let you pick which device/plot to
  view (currently it always polls `"default"`).
- **Battery + solar power**: for field deployment away from a wall outlet,
  a small solar panel + LiPo battery + charge controller (e.g. TP4056) lets
  the NodeMCU run unattended; increase `SEND_INTERVAL_MS` to conserve power.
