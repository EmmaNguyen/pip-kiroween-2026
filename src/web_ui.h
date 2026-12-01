#pragma once

#include "sensors.h"
#include <WebServer.h>

void registerWebRoutes(WebServer& server, PlantReadings (*getter)());
