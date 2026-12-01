#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include "config.h"
#include "sensors.h"
#include "web_ui.h"

WebServer server(HTTP_PORT);
static unsigned long lastRead = 0;
static PlantReadings cached{};

PlantReadings getCachedReadings() {
  if (millis() - lastRead >= READ_INTERVAL_MS) {
    cached = readSensors();
    lastRead = millis();
  }
  return cached;
}

void setup() {
  Serial.begin(115200);
  delay(300);

#if !MOCK_SENSORS
  initSensors();
#endif

  Serial.println();
  Serial.println("Plant monitor starting…");
#if MOCK_SENSORS
  Serial.println("MOCK_SENSORS=1 — demo values only");
#else
  Serial.println("Live sensor mode");
#endif

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("Connecting to %s", WIFI_SSID);
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED && tries < 40) {
    delay(500);
    Serial.print(".");
    tries++;
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("IP: http://");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("WiFi not connected yet — check include/config.h; will keep retrying");
  }

  WiFi.setAutoReconnect(true);

  cached = readSensors();
  lastRead = millis();

  // Always start the server so it is reachable as soon as WiFi comes up.
  registerWebRoutes(server, getCachedReadings);
  server.begin();
}

void loop() {
  static unsigned long lastRetry = 0;
  static bool wasConnected = WiFi.status() == WL_CONNECTED;

  bool connected = WiFi.status() == WL_CONNECTED;
  if (connected && !wasConnected) {
    Serial.print("WiFi connected. IP: http://");
    Serial.println(WiFi.localIP());
  }
  wasConnected = connected;

  if (!connected && millis() - lastRetry >= 10000) {
    lastRetry = millis();
    Serial.println("WiFi down — retrying");
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }

  server.handleClient();
}
