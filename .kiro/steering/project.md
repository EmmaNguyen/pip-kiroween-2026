# Pip's Tree House (plant monitor)

## Layout
- `dashboard/public/about/`: landing page, served at `/`
- `dashboard/public/harvest/`: Harvest dashboard, served at `/dashboard`
- `dashboard/public/phone/`: camera page for the old phone (Android 6, Chrome 60)
- `dashboard/src/`: React app (welcome page at `/welcome`)
- `relay/`: Cloudflare Worker (API, Workers AI, KV, D1, static assets)
- `demo/source/`: demo video source (serve on port 8810, then `node render.mjs`)

## Rules
- Camera page scripts must run on Chrome 54: build with `node scripts/legacy-scripts.mjs`.
- Never commit or print `include/config.h`, `relay/.tokens`, `relay/.dev.vars` or `relay/.photos/`.
- The photo is private. Public pages use `/api/summary` only.
- Bump `?v=N` on harvest script tags when they change.

## Deploy
`cd dashboard && npx vite build && node scripts/legacy-scripts.mjs && cd ../relay && npm run deploy`

## Working with Emma
- Show a mock before any visual change.
- Short, plain answers. Pip's messages are 1-2 sentences.
- After a deploy, remind her to hard-reload (Cmd+Shift+R, or pull to refresh on the phone).
