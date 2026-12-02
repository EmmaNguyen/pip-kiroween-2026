<div align="center">

# 🐿️ Pip's Tree House

**An old Android phone watches a seedling, and Pip the squirrel tells you how it's doing.**

[![Kiroween 2026](https://img.shields.io/badge/Kiroween-2026-7b3fe4)](https://kiroween.devpost.com/)
[![Category: Frankenstein](https://img.shields.io/badge/category-Frankenstein-2e7d32)](devpost/SUBMISSION.md)
[![Built with Kiro](https://img.shields.io/badge/built%20with-Kiro-ff9900)](.kiro/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)](relay/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[**Live site**](https://plant.kiro-plants.workers.dev) ·
[**Dashboard**](https://plant.kiro-plants.workers.dev/dashboard) ·
[**30 s demo video**](https://plant.kiro-plants.workers.dev/#demo) ·
[**Devpost write-up**](devpost/SUBMISSION.md)

<img src="devpost/screenshots/2-dashboard.png" alt="Harvest dashboard: Pip the squirrel in a tree house, the seedling in a jar, warmth and air gauges and a growth timeline" width="860">

</div>

## Overview

A 2015 Android phone running Chrome 60 sits next to a seedling growing in clay pebbles and water.
Once an hour it checks leaf colour on the device and photographs an LCD thermometer. A Cloudflare
Worker reads the thermometer with a vision model, stores the numbers, and serves a farm-game
dashboard that judges warmth and humidity against what the plant's current growth stage needs.

No extra hardware, no server to keep running, and it fits in Cloudflare's free tier.

### Why Frankenstein

The project stitches together parts that were never meant to meet:

| Part | Role |
|---|---|
| Android 6 phone, Chrome 54–60 | Camera and leaf-colour sensor. Scripts are compiled down to Chrome 54. |
| Workers AI (Mistral Small 3.1 vision) | Reads temperature and humidity off a photo of a cheap LCD thermometer. |
| Cloudflare Worker, KV, D1, Durable Objects | API, storage, diagnostics and exact per-IP rate limits. |
| Farm-game UI | Pip, hearts, growth stages and care tips instead of charts. |
| ESP32 + DHT22 (optional) | The original sensor build, kept as firmware in `src/`. |

## Highlights

- **Privacy by design.** Leaf colour is measured on the phone and only a few numbers are sent.
  Photos are kept 24 hours behind a read token and never appear on a public page.
- **Hardened API.** HTTPS only with HSTS, separate read and write tokens compared in constant time,
  per-IP limits checked before the token, whitelisted and range-checked fields, capped body sizes.
- **AI output is treated as untrusted.** The model's answer is only accepted as two numbers inside
  plausible ranges, so text in a photo can't change anything else.
- **Built for an unattended old phone.** Keep-awake, self-recovery after idling, and anonymous
  diagnostics so failures on the real device can be debugged remotely (`npm run diag`).
- **Stage-aware advice.** Ideal ranges change from Seed to Grown, so "25 °C" can be ideal on day 2
  and "a bit warm" on day 11.
- **Original demo assets.** The demo video is an HTML timeline rendered frame by frame with
  headless Chrome, with chiptune music generated in Python (`demo/source/`).

## Tech stack

| Layer | Technology |
|---|---|
| Camera page | Vanilla JavaScript, `getUserMedia`, `ImageCapture`, compiled to Chrome 54 with esbuild and checked with acorn |
| Backend | Cloudflare Workers, Workers AI, KV, D1, Durable Objects, Rate Limiting, Cron Triggers |
| Dashboards | HTML/CSS/JS (Harvest dashboard, landing page), React 19 + TypeScript + Vite (welcome page) |
| Demo video | HTML/CSS animation, Chrome DevTools Protocol, ffmpeg, Python audio synthesis |
| Firmware (optional) | ESP32, PlatformIO, Arduino framework, DHT22 |

## Quick start

```bash
git clone https://github.com/EmmaNguyen/pip-kiroween-2026.git && cd pip-kiroween-2026
cd dashboard && npm install && npm run build          # pages, plus phone scripts for old browsers
cd ../relay && npm install && npx wrangler login
npx wrangler secret put WRITE_TOKEN && npx wrangler secret put READ_TOKEN
npx wrangler deploy
```

Create the KV namespace and D1 database first; see [Setup and deployment](#setup-and-deployment).
Then open `https://<your-address>/c` on the phone and `https://<your-address>/dashboard` anywhere.

## Built with Kiro

The whole project was built in conversation with [Kiro](https://kiro.dev):

- **Steering.** `.kiro/steering/project.md` gives Kiro the layout, the deploy command and the
  project rules (Chrome 54 compatibility, files that must never be committed, photo privacy).
- **Mock first.** Every visual change started as a mock that was approved before any code
  changed. The mocks are in `docs/mocks/`.
- **Debugging a real device.** The anonymous diagnostics pipeline (`/api/diag`, D1,
  `npm run diag`) let Kiro see exactly which step failed on the Android 6 phone.

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Repository layout](#repository-layout)
- [Setup and deployment](#setup-and-deployment)
- [Using it](#using-it)
- [Relay API](#relay-api)
- [Growth stages and ideal conditions](#growth-stages-and-ideal-conditions)
- [Security and privacy](#security-and-privacy)
- [Limits and free-tier usage](#limits-and-free-tier-usage)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Optional: ESP32 sensor firmware](#optional-esp32-sensor-firmware)
- [License and credits](#license-and-credits)

---

## Features

| Route | Page | Access |
|---|---|---|
| `/` | **Landing page.** Pip's tree house, how it works, live warmth and humidity, demo video. | Public |
| `/dashboard` | **Harvest dashboard.** Pip, hearts, gauges, growth timeline, care tips. Tap the jar for a close-up of the plant. | Public summary |
| `/welcome` | **Welcome page.** Drawn plant for its stage, live card with verdicts and the phone's battery. | Public summary |
| `/phone/` (`/c`, `/cam`) | **Camera page** for the phone at the plant. | Write token |

**Camera page**
- Sends **one update an hour**: it measures leaf colour **on the phone** (only a few numbers are
  sent), then takes a photo for the thermometer if that box is ticked.
- Sends an extra photo whenever you tap **📷 Send photo** twice.
- **Resizable leaf frame.** A frame over the live preview picks which part of the picture is
  checked for leaf colour (Full, Free, 1:1, 4:3, 3:4, 16:9 or 9:16). The choice is remembered.
- Optional flash for dark photos: the camera's own photo flash, on only during the capture.
- Keeps old phones awake and recovers by itself after the phone idles.
- Scripts are compiled down to Chrome 54, and a small ES5 safety net reports if they still fail.
- Hidden debug mode (`#debug`), unlocked only by a valid write token.

**Relay** (Cloudflare Worker)
- Stores the latest readings, the plant name and planting date, and one photo (deleted after 24 h).
- Reads the thermometer in each photo with Workers AI and saves temperature and humidity.
- Serves every page from the same HTTPS origin, so no CORS is needed.
- Enforces HTTPS, token checks, per-IP rate limits and strict input validation.
- Answers byte-range requests for videos, which Safari on iPhone requires.

**Dashboards**
- Growth stage (Seed → Sprouting → Sprout → Seedling → Grown) from the planting date.
- Warmth and air humidity judged against what the current stage needs, with the ideal ranges.
- Pip's mood, hearts and a one- or two-line care tip.
- The React app also contains a token-protected view with the latest photo and a simulator
  fallback (`App.tsx`). It is not routed on the live site; see [Known limitations](#known-limitations).

**Diagnostics**
- Every page load reports anonymous steps and errors (device type, browser, camera steps), so
  problems on a real phone can be seen without asking for logs. Turn off with `#nodiag`.

---

## How it works

```mermaid
flowchart LR
  subgraph Phone["Old phone at the plant (/phone/)"]
    CAM[Camera] --> LEAF[Leaf colour check<br/>on the phone]
    CAM --> PHOTO[Photo<br/>tap twice or hourly]
  end

  subgraph CF["Cloudflare Worker (relay)"]
    INGEST["/api/ingest"] --> KV[(KV: latest readings,<br/>plant info, 1 photo)]
    PHOTOAPI["/api/photo"] --> KV
    PHOTOAPI --> AI[Workers AI<br/>reads the thermometer]
    AI --> KV
    SUMMARY["/api/summary"] --> KV
    DIAG["/api/diag"] --> D1[(D1: diagnostics,<br/>7 days)]
  end

  LEAF -- "numbers only<br/>(write token)" --> INGEST
  PHOTO -- "JPEG ≤ 300 KB<br/>(write token)" --> PHOTOAPI
  DASH["Landing page and dashboards<br/>any browser"] -- "public, no photo" --> SUMMARY
  Phone -. "anonymous steps" .-> DIAG
```

1. **Leaf readings.** Once an hour the camera page takes a 160×120 snapshot in memory, counts
   green versus yellow/brown pixels, throws the image away, and sends a few numbers
   (`green_pct`, `brown_pct`, `leaf_health`, `battery`).
2. **Thermometer readings.** Right after the hourly reading, a photo (a real camera still, up to
   1280 px, JPEG under 300 KB) is sent if **Send a photo every hour** is ticked, and also whenever
   you tap **📷 Send photo** twice. The relay stores it for 24 hours and asks a vision model
   (`@cf/mistralai/mistral-small-3.1-24b-instruct`) for the temperature and humidity on the
   display. Both numbers must be read and plausible (−20 to 60 °C, 0 to 100 %) or nothing is saved.
3. **Outdoor option.** If the camera page is set to *Outdoors*, it also fetches local weather
   from Open-Meteo using rounded coordinates. The coordinates are never sent to the relay.
4. **Dashboards.** Read the public `/api/summary`, work out the growth stage from the planting
   date, and judge the readings against that stage's ideal ranges. The token-protected React view
   polls `/api/latest` and can show the photo.
5. **Sprout counts.** After answering the phone, the relay asks the same model to count the sprouts
   among the pebbles and give each one a stage (seed, root showing, two seed leaves, real leaves).
   The result is stored for the last 48 photos and read with `npm run sprouts`.

Nothing in the data path depends on a computer being on: the phone talks to Cloudflare, and the
dashboards read from Cloudflare.

---

## Repository layout

```
.kiro/steering/            Kiro steering: layout, rules and deploy command
dashboard/                 Web pages (React + TypeScript + Vite, plus static pages)
  src/
    App.tsx                Token-protected view: plant, growth bar, conditions panel, photo
    Welcome.tsx            Welcome page (/welcome)
    growth.ts              Growth stages from the planting date
    conditions.ts          Ideal warmth/humidity per stage, and the health verdict
    plantHealth.ts         Generic health scoring (simulator and preview buttons)
    hooks/usePlantData.ts  Polls the relay; falls back to the simulator
    components/            GrowthSprite (jar of pebbles), PlantSprite (potted plant)
  public/
    about/                 Landing page (served at /): index.html, scene.jpg, demo.mp4 (720p)
    harvest/               Harvest dashboard (served at /dashboard): harvest.js/.css, jarpop.js
    phone/                 Camera page: index.html, phone.js, compat.js, keepawake.mp4
    diag.js                Anonymous diagnostics client
    _headers               Security headers (CSP, frame and referrer policy)
  scripts/legacy-scripts.mjs   Compiles phone scripts to Chrome 54 and checks the result
relay/                     Cloudflare Worker
  src/index.js             API, validation, rate limits, AI reading, static files, routes
  wrangler.toml            Bindings: assets, KV, D1, Workers AI, Durable Object, rate limiter, cron
  migrations/0001_diag.sql D1 schema for diagnostics
  scripts/                 `npm run diag`, `npm run photo`, `npm run sprouts`
demo/
  pip-demo.mp4             The 30-second demo video (1080p)
  source/                  Video source: timeline.html, render.mjs, music.py, assets/
docs/
  mocks/                   Design mocks (HTML and SVG)
  qr/                      QR codes for the dashboard and camera page
  screenshots/             Camera page screenshots
devpost/                   Kiroween 2026 submission: write-up, checklist, screenshots
src/, include/, platformio.ini   Optional ESP32 firmware
```

---

## Setup and deployment

### Prerequisites
- Node.js 20+ and npm
- A free Cloudflare account
- For the old Android phone: see [Troubleshooting](#android-6-certificate-warning) about the
  HTTPS certificate

### 1. Build the dashboard and phone pages
```bash
cd dashboard
npm install
npm run build      # type-check, Vite build, then compile phone scripts for old browsers
```

### 2. Create the Cloudflare resources
```bash
cd ../relay
npm install
npx wrangler login
npx wrangler kv namespace create PLANT_KV          # put the id in wrangler.toml
npx wrangler d1 create plant-diag                  # put the database_id in wrangler.toml
npx wrangler d1 migrations apply plant-diag --remote
```
Workers AI, the rate limiter and the `AuthGuard` Durable Object need no setup beyond the bindings already in `wrangler.toml`; the Durable Object is created on the first deploy.

### 3. Set the two secrets
Use two different values. The write token is typed on the camera phone once; the read token on each
device that opens the dashboard.
```bash
npx wrangler secret put WRITE_TOKEN     # for the camera page (phone or sensor)
npx wrangler secret put READ_TOKEN      # for the dashboard
```
A four-word passphrase plus a number (for example `word-word-word-word-42`) is easy to type and,
combined with the rate limit, safe against guessing. Keep a private copy; `relay/.tokens` and
`relay/.dev.vars` are git-ignored for that purpose.

### 4. Deploy
```bash
npx wrangler deploy
```
The output shows the address, for example `https://plant.<your-subdomain>.workers.dev`. The first
deploy asks you to register a `workers.dev` subdomain.

### Local development
```bash
# relay/.dev.vars (git-ignored)
WRITE_TOKEN=local-write-token
READ_TOKEN=local-read-token
```
```bash
cd relay && npx wrangler d1 migrations apply plant-diag --local && npm run dev   # :8787
cd dashboard && npm run dev                                                     # :5173, proxies /api to :8787
```
Workers AI calls go to Cloudflare even in local mode and count toward usage.

---

## Using it

### Camera phone
1. Open `https://<your-address>/c` (or scan `docs/qr/camera-qr.png`).
2. Enter the write token, choose *Indoors* or *Outdoors*, and tap **Start watching**. Allow the camera.
3. Optional: tick **Send a photo every hour** so the thermometer is read automatically.
4. In **Your plant**, enter the plant name and planting date once and tap **Save plant**.
5. Keep the page open and the phone charging. On Android, turn on
   **Settings → Developer options → Stay awake** so the screen never sleeps.

Point the camera so it sees the leaves, and the thermometer display face-on and large enough to read.

### Landing page and dashboards
Open `https://<your-address>/` for the landing page and demo video, and `/dashboard` for the
Harvest dashboard (tap the jar to see the plant). `/welcome` has the older welcome page with the
live card.

On the welcome page, the chip under the name shows whether the camera is connected. The preview buttons (Thriving, Okay,
Thirsty, Needs care) show each mood and do not change any data.

### Maintenance commands (in `relay/`)
| Command | What it does |
|---|---|
| `npm run diag` | Diagnostics from the last hour, grouped by visit (`npm run diag -- 1440` for 24 h) |
| `npm run tail` | Live log of requests and AI answers |
| `npm run photo` | Downloads the latest photo to `relay/.photos/latest.jpg` (git-ignored) |
| `npm run sprouts` | The AI's sprout count and the stage of each sprout for recent photos (`npm run sprouts -- 24`) |
| `npm run deploy` | Deploys the Worker and the built pages |

---

## Relay API

All endpoints are HTTPS only. Requests with a token are limited to 20 per minute per IP address,
checked before the token, so guessing is capped regardless of whether a guess is right. The count
is exact: one Durable Object per IP handles that IP's requests one at a time.

| Endpoint | Token | Purpose and rules |
|---|---|---|
| `POST /api/ingest` | write | Store numbers from `source: "phone"` or `"sensor"`. Whitelisted fields with fixed ranges, max 1 KB, one write per source every 2 minutes. Server time is used. |
| `GET /api/latest` | read | Latest phone and sensor readings, plant name and planting date. |
| `GET /api/summary` | none | Public summary for the landing page and dashboards: plant name, planting date, latest warmth and humidity, leaf greenness, camera last-seen time, and the camera phone's battery and charging state. No pixel counts or photos. 60 per minute per IP, cached 30 s. |
| `POST /api/plant` | write | Set `{ name, planted }`. Name 1–30 characters without `<`, `>` or control characters; real date, not in the future, at most 2 years ago. |
| `POST /api/photo` | write | `image/jpeg` up to 300 KB, one per minute. Kept 24 hours; the response includes what was read from the thermometer. |
| `GET /api/photo` | read | The latest photo, for the token-protected view. Never on a public page. |
| `POST /api/debug` | write | Shows what is stored and, given a payload, what `/api/ingest` would do. Never writes. |
| `POST /api/diag` | none | Anonymous diagnostics. Max 4 KB and 10 events per post, 60 events per visit, 3000 per day, 30 posts per minute per IP. Other websites' posts are refused. |
| `GET /c`, `GET /cam` | none | Redirect to `/phone/`. |
| `GET /` | none (page) | The landing page (`/about/`). |
| `GET /dashboard` | none (page) | The Harvest dashboard (`/harvest/`). |
| `GET /welcome` | none (page) | The older welcome page with the live card. |
| `GET *.mp4` | none | Videos, with byte-range (`206`) support for iPhone Safari. |

Plain `http://` page requests are redirected to `https://`; plain-`http://` API calls are refused
with `403`, so a token is never accepted unencrypted.

---

## Growth stages and ideal conditions

The stage is counted from the planting date (planting day is day 0). The day ranges and conditions
are general guidance for cabbage and similar leafy seeds at about 25 °C. Adjust them in
`dashboard/src/growth.ts` and `dashboard/src/conditions.ts` for other plants.

| Stage | From day | Ideal warmth (acceptable) | Ideal air humidity (acceptable) | Water in LECA |
|---|---|---|---|---|
| Seed | 0 | 20–30 °C (10–35) | 70–90 % (40–95) | Just under the top pebbles; lid on |
| Sprouting | 2 | 20–30 °C (10–35) | 70–90 % (40–95) | Just under the top pebbles; lid on |
| Sprout | 5 | 18–25 °C (12–30) | 60–80 % (45–90) | 1–2 cm below the top; air daily; bright light |
| Seedling | 13 | 16–22 °C (10–28) | 50–70 % (40–85) | Bottom third; start quarter-strength hydroponic nutrients |
| Grown | 36 | 15–20 °C (7–27) | 50–70 % (40–85) | Bottom third with nutrients; change water weekly |

How the dashboard judges a reading:
- Inside the ideal range: **ideal**. Inside the acceptable range: **a bit cool / warm / dry / humid**
  (mood *Okay*). Outside it: **too …** (air too dry makes the plant *Thirsty*; anything else too far
  off makes it *Stressed*).
- Leaf colour only counts from the Seedling stage. Before that the camera mostly sees brown
  pebbles, which would wrongly look like dying leaves.

---

## Security and privacy

**Secrets and access**
- Two separate tokens: the write token cannot read, and the read token cannot write.
- The public summary (landing page and dashboards) is public by design. It shows the plant name, planting date, the
  latest warmth and humidity, and the camera phone's battery and charging state to anyone with
  the link. Everything else needs a token.
- Photos are visible in the token-protected view to anyone with the **read token**, so use a strong read
  token if the camera can see people or screens. The relay
  rejects everything if a secret is not configured, and compares tokens in constant time.
- Tokens are stored in each browser's localStorage. Use them only on your own devices.

**Transport and browser protection**
- HTTPS only, with HSTS (one year). No CORS headers, so other websites cannot read the API.
- Content Security Policy on both pages; framing is blocked; `nosniff` and `no-referrer` everywhere.
  The camera page may only use the camera and location on its own origin.

**Input handling**
- Every field is whitelisted and range-checked. Request bodies are read with a hard size cap, so a
  huge or endless upload is never buffered. Diagnostics queries are parameterized.
- The AI's answer is used only as two range-checked numbers, so text in a photo cannot change
  anything else.

**What leaves the phone, and where it goes**

| Data | When | Goes to | Kept |
|---|---|---|---|
| Leaf colour numbers, battery level and charging state | Once an hour | Cloudflare KV | Until replaced (one earlier battery reading is kept for the drain rate) |
| Photo | Only when tapped twice, or hourly if ticked | Cloudflare KV and Workers AI; viewable with the read token | 24 hours |
| Sprout counts (count, stage and rough position of each sprout) | With each photo | Cloudflare KV, read with `npm run sprouts`; not shown on any page | Last 48 photos |
| Rounded location | Outdoor mode only | Open-Meteo (never the relay) | Not by this project |
| Diagnostics (OS, browser, steps, errors) | Every page load, unless `#nodiag` | Cloudflare D1 | 7 days |

Diagnostics never include photos, location, tokens, IP addresses or the full user-agent string, and
token values are scrubbed on the server as a second safeguard. Photos show whatever the camera
sees, including screens in the background, so point the camera at the plant only.

**Old phones.** An Android 6 phone no longer receives security updates. Use it only as the camera:
don't sign in to other accounts on it, and keep it on your home Wi-Fi.

---

## Limits and free-tier usage

| Resource | Free allowance | This project |
|---|---|---|
| KV writes | 1000 / day | 24 hourly readings + ~4 per photo (≈ 120 a day with hourly photos) |
| Workers AI | Daily free allocation | Capped at 50 thermometer reads and 30 sprout counts per day |
| D1 writes | 100 000 / day | Capped at 3000 diagnostic events per day |
| Worker requests | 100 000 / day | A few thousand |
| Durable Object requests | 100 000 / day | One per token request (a few hundred) |

The daily AI cap resets at midnight UTC. Photos are still stored when it is reached, but the
thermometer is not read until the reset.

---

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Stuck on the start page; **Start watching** just reloads | Browser too old to run the scripts. The build compiles them for Chrome 54+; if it still fails, the page says so and reports the error to diagnostics. Update Chrome if possible. |
| "This page opened with http://" | Open the address with `https://`. The relay redirects automatically. |
| <a id="android-6-certificate-warning"></a>Certificate warning on Android 6 | `workers.dev` uses Let's Encrypt, whose ISRG Root X1 certificate Android added in 7.1.1. Install ISRG Root X1 as a user certificate (Settings → Security → Install from storage) after checking its SHA-256 fingerprint starts `96:BC:EC:06` and ends `BD:DF:08:C6`, or use a newer phone. |
| "Waiting for camera permission" | Tap **Allow** in the browser prompt. If none appears, allow the camera in the site settings next to the address bar. |
| "The camera turned on but isn't sending a picture" | Another tab or app holds the camera. Close it and reload. |
| "The relay rejected the write token" | Tokens are case-sensitive. The token field turns off auto-capitalization, but check the first letter. |
| Readings stop when the phone is left alone | The screen went to sleep. Turn on **Developer options → Stay awake**. The page also recovers by itself when the phone wakes. |
| The flash light stays on | The page now uses the camera's photo flash (Chrome's `ImageCapture`), which the camera turns off by itself, and never uses flashlight ("torch") mode, which stayed on with some older phones. If a light is still on from before: tap **Stop**, close Chrome, or toggle **Flashlight** in quick settings. If the phone has no photo flash, dark photos are taken without one. |
| Thermometer not read, or odd values | Hold the display close, straight on and in good light. A flash reflection can cause misreads. |
| "Too many requests" | More than 20 token requests in a minute from one address. Wait a minute. |

For anything else, run `npm run diag` in `relay/` to see each step a device reported.

---

## Known limitations
- **The token-protected view is not routed.** `/dashboard` now serves the Harvest dashboard, so
  the React view in `App.tsx` (with the photo) has no address. Use `npm run photo` to see photos.
- **Leaf health is a colour ratio**, not a plant-health diagnosis. It is ignored until the seedling stage.
- **Thermometer reading uses AI** and can misread, especially with glare. It is only saved when both
  numbers are plausible, but a wrong-but-plausible value is possible.
- **The thermometer measures where it sits.** On top of a covered cup it reads room air, not the air
  around the seeds.
- **Readings are not aged on the dashboard.** If the camera stops, the last temperature and humidity
  stay on screen until a new photo arrives.
- **The dashboard needs a modern browser**; only the camera page supports very old phones.
- **The ESP32 firmware does not send to the relay yet.** The relay accepts `source: "sensor"`, but
  the firmware only serves its own local page.
- **The diagnostics limit is approximate** (Cloudflare counts it per location). The token limit is exact.

---

## Optional: ESP32 sensor firmware

The original version of this project was an ESP32 that serves its own page on the local network.
It is kept in `src/`, `include/` and `platformio.ini`. The camera setup above does not need it.

```bash
cp include/config.example.h include/config.h   # set WIFI_SSID and WIFI_PASSWORD (git-ignored)
pio run -t upload            # mock mode: simulated readings, no sensors needed
pio run -e esp32dev-live -t upload   # real sensors
pio device monitor           # prints the board's local address
```

| Part | ESP32 pin |
|---|---|
| DHT22 VCC / GND / DATA | 3.3 V / GND / GPIO 4 (10 kΩ pull-up from DATA to 3.3 V) |
| Capacitive soil sensor VCC / GND / AOUT | 3.3 V / GND / GPIO 34 (not used with LECA) |

On WiFi failure the board keeps retrying in the background, and failed DHT reads are reported as
`null` rather than 0. The board's `GET /api/readings` returns
`{"mock":true,"soil_percent":38.2,"humidity_rh":71.0,"temp_c":28.1,"soil_mv":1850}`.

---

## License and credits

Released under the [MIT License](LICENSE). © 2026 Emma Nguyen.

The art direction is inspired by cozy farm games such as Harvest Moon. All artwork, characters
and music in this repository are original; no assets from those games are used. Harvest Moon is a
trademark of its respective owner.

