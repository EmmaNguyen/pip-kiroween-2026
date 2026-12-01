# Pip's Tree House

Draft text for the Kiroween 2026 Devpost form. Copy each section into the matching field.
Lines marked **TODO** need Emma's input.

- **Live site:** https://plant.kiro-plants.workers.dev
- **Dashboard:** https://plant.kiro-plants.workers.dev/dashboard
- **Repo:** TODO (public GitHub URL)
- **Video:** TODO (YouTube or Vimeo link to `demo/pip-demo.mp4`, 30 s)
- **Category:** Frankenstein (backup: Costume Contest)
- **Team:** Emma Nguyen (solo)

## Why Frankenstein
It stitches together parts that were never meant to meet: a 2015 Android phone running
Chrome 60, a modern AI vision model reading an LCD thermometer, a Cloudflare Worker, an
optional ESP32 sensor and a farm-game interface, all keeping one seedling alive.

## Tagline
An old Android phone watches a seedling, and Pip the squirrel tells you how it's doing.

## Inspiration
I had an old Android 6 phone in a drawer and a seedling growing in clay pebbles and water. I
wanted to know if it was warm and humid enough without checking it all day, and I wanted the
answer to feel like a cozy farm game instead of a chart.

## What it does
- The old phone sits next to the plant and opens a camera page. Once an hour it measures leaf
  colour on the phone and sends a photo of a thermometer.
- A Cloudflare Worker reads the thermometer with an AI vision model and stores warmth and humidity.
- The dashboard shows Pip's tree house: the plant's growth stage (Seed → Sprouting → Sprout →
  Seedling → Grown), hearts, and whether warmth and air are right for that stage. Tap the jar to
  see the plant up close.
- Pip says one or two lines of advice, like "Lift the lid daily and give bright light."
- The photo stays private. Public pages only show a few numbers.

## How we built it
- **Camera page:** plain JavaScript compiled down to Chrome 54 so it runs on Android 6, with
  keep-awake and self-recovery for an old phone left on for days.
- **Relay:** a Cloudflare Worker with Workers AI (thermometer reading), KV (readings and photo),
  D1 (diagnostics), a Durable Object (exact per-IP rate limits) and static assets.
- **Dashboards:** a Harvest Moon-style page in HTML, CSS and JavaScript, plus a React + TypeScript
  + Vite app for the welcome page.
- **Demo video:** an animated HTML timeline recorded frame by frame with headless Chrome, with
  original chiptune music generated in Python.
- **Optional:** ESP32 firmware for a real temperature and humidity sensor.

## How Kiro helped
TODO: Emma, write this in your own words. Ideas to cover:
- Which features you built by chatting with Kiro (camera page, relay, dashboards, jar popup,
  landing page, demo video).
- Mocks first: Kiro showed design mocks before each visual change (see `docs/mocks/`).
- Debugging the old phone with the diagnostics log.
- Any specs, steering files or hooks you used (they should be in `.kiro/`).

## Challenges
- Getting a modern camera page to run on Chrome 54–60 on Android 6.
- Keeping an old phone awake and sending for days without anyone touching it.
- Reading a small LCD thermometer reliably from a photo.
- Safari on iPhone refuses to play video without byte-range support, so the Worker had to add it.

## Accomplishments
- A phone from a drawer became a working plant sensor with no extra hardware.
- The whole thing runs on Cloudflare's free tier.
- Tokens, rate limits and HTTPS-only APIs, and the photo is never public.

## What we learned
TODO

## What's next
- Ask the phone to take a photo on demand from the dashboard.
- More Harvest Moon-style interaction with Pip (watering, chores).
- Support for more plants and their ideal conditions.

## Built with
cloudflare-workers, workers-ai, cloudflare-kv, cloudflare-d1, durable-objects, javascript,
typescript, react, vite, html, css, python, esp32, kiro

## Screenshots
In `devpost/screenshots/`:
1. `1-landing.png`: landing page
2. `2-dashboard.png`: Harvest dashboard
3. `3-dashboard-phone.png`: dashboard on a phone
4. `4-pip-scene.png`: Pip's tree house artwork
