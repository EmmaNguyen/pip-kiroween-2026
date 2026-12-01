#include "sensors.h"
#include "config.h"

#if MOCK_SENSORS

PlantReadings readSensors() {
  unsigned long t = millis() / 1000;
  float soil = 32.0f + 12.0f * sinf(t * 0.02f);
  float humidity = 65.0f + 8.0f * sinf(t * 0.015f + 1.0f);
  float temp = 27.0f + 2.5f * sinf(t * 0.01f + 2.0f);

  PlantReadings r{};
  r.soilPercent = soil;
  r.humidityRh = humidity;
  r.tempC = temp;
  r.soilMv = (int)(SOIL_WET_MV + (SOIL_DRY_MV - SOIL_WET_MV) * (1.0f - soil / 100.0f));
  r.mock = true;
  return r;
}

#else

#include <DHT.h>

static DHT dht(DHT_PIN, DHT_TYPE);

static int soilPercentFromMv(int mv) {
  if (mv >= SOIL_DRY_MV) {
    return 0;
  }
  if (mv <= SOIL_WET_MV) {
    return 100;
  }
  return (int)((SOIL_DRY_MV - mv) * 100.0f / (SOIL_DRY_MV - SOIL_WET_MV));
}

void initSensors() {
  dht.begin();
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
}

PlantReadings readSensors() {
  long sum = 0;
  const int samples = 8;
  for (int i = 0; i < samples; i++) {
    sum += analogReadMilliVolts(SOIL_ADC_PIN);
    delay(5);
  }
  int soilMv = (int)(sum / samples);

  PlantReadings r{};
  r.soilMv = soilMv;
  r.soilPercent = soilPercentFromMv(soilMv);
  r.humidityRh = dht.readHumidity();
  r.tempC = dht.readTemperature();
  r.mock = false;

  // Leave NaN as-is so the API reports null instead of a fake 0 reading.
  return r;
}

#endif
