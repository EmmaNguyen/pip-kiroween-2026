#include "web_ui.h"
#include <Arduino.h>

static PlantReadings (*readFn)() = nullptr;

static const char PAGE[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Plant monitor</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, sans-serif;
      margin: 0; padding: 1.25rem;
      background: #0f1410; color: #e8f0e8;
      min-height: 100vh;
    }
    h1 { font-size: 1.15rem; font-weight: 500; margin: 0 0 1rem; color: #a8d4b0; }
    .badge {
      display: inline-block; font-size: 0.7rem; padding: 0.2rem 0.5rem;
      border-radius: 4px; background: #3a4a30; color: #c8e8c0; margin-bottom: 1rem;
    }
    .grid { display: grid; gap: 0.75rem; }
    .card {
      background: #1a241c; border: 1px solid #2a3830;
      border-radius: 12px; padding: 1rem 1.1rem;
    }
    .label { font-size: 0.75rem; color: #8aa898; }
    .value { font-size: 2rem; font-weight: 500; margin-top: 0.25rem; }
    .value small { font-size: 1rem; color: #8aa898; }
    .meta { font-size: 0.8rem; color: #6a8878; margin-top: 1rem; }
    a { color: #7ab8e8; }
  </style>
</head>
<body>
  <h1>Outdoor plant</h1>
  <span class="badge" id="mode">…</span>
  <div class="grid">
    <div class="card"><div class="label">Soil moisture</div><div class="value" id="soil">—</div></div>
    <div class="card"><div class="label">Air humidity</div><div class="value" id="rh">—</div></div>
    <div class="card"><div class="label">Temperature</div><div class="value" id="temp">—</div></div>
  </div>
  <p class="meta">Raw soil: <span id="mv">—</span> mV · <a href="/api/readings">JSON</a></p>
  <script>
    async function pull() {
      const r = await fetch('/api/readings');
      const j = await r.json();
      document.getElementById('mode').textContent = j.mock ? 'Mock data (no sensors)' : 'Live sensors';
      document.getElementById('soil').innerHTML = j.soil_percent.toFixed(0) + '<small> %</small>';
      document.getElementById('rh').innerHTML = j.humidity_rh == null ? '—' : j.humidity_rh.toFixed(0) + '<small> % RH</small>';
      document.getElementById('temp').innerHTML = j.temp_c == null ? '—' : j.temp_c.toFixed(1) + '<small> °C</small>';
      document.getElementById('mv').textContent = j.soil_mv;
    }
    pull();
    setInterval(pull, 5000);
  </script>
</body>
</html>
)rawliteral";

void registerWebRoutes(WebServer& server, PlantReadings (*getter)()) {
  readFn = getter;

  server.on("/", HTTP_GET, [&server]() {
    server.sendHeader("Cache-Control", "no-store");
    server.send_P(200, "text/html", PAGE);
  });

  server.on("/api/readings", HTTP_GET, [&server]() {
    PlantReadings r = readFn();
    String json = "{";
    json += "\"mock\":" + String(r.mock ? "true" : "false") + ",";
    json += "\"soil_percent\":" + String(r.soilPercent, 1) + ",";
    json += "\"humidity_rh\":" + (isnan(r.humidityRh) ? String("null") : String(r.humidityRh, 1)) + ",";
    json += "\"temp_c\":" + (isnan(r.tempC) ? String("null") : String(r.tempC, 1)) + ",";
    json += "\"soil_mv\":" + String(r.soilMv);
    json += "}";
    server.sendHeader("Cache-Control", "no-store");
    server.send(200, "application/json", json);
  });
}
