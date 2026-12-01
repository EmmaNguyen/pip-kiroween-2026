#pragma once

#include <Arduino.h>

struct PlantReadings {
  float soilPercent;
  float humidityRh;
  float tempC;
  int soilMv;
  bool mock;
};

PlantReadings readSensors();

#if !MOCK_SENSORS
void initSensors();
#endif
