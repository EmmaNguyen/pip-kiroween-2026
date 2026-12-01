// Phone camera client. Everything image-related stays on this device.
"use strict";

const SEND_EVERY_MS = 60 * 60 * 1000; // one update an hour: reading, then photo
const SAMPLE_W = 160;
const SAMPLE_H = 120;
const MIN_PLANT_PCT = 3; // below this the frame probably has no plant in it
const MAX_LOG_LINES = 200;
// Debug is requested with #debug (or ?debug) and unlocked only by a valid write token.
const DEBUG_REQUESTED = /(^|[?#&])debug\b/.test(location.search + location.hash);

const $ = (id) => document.getElementById(id);
const setup = $("setup");
const running = $("running");
const video = $("preview");
const statusEl = $("status");
const banner = $("banner");
const debugPanel = $("debug");
const debugLog = $("dbg-log");
const debugCanvas = $("dbg-canvas");
const debugNumbers = $("dbg-numbers");

let stream = null;
let timer = null;
let wakeLock = null;
let place = "outdoor";
let connected = false;
let debugOn = false;
const logLines = [];

$("token").value = localStorage.getItem("plant.writeToken") ?? "";

// "Show" lets you check the token before starting; it hides again when you start.
function showToken(visible) {
  $("token").type = visible ? "text" : "password";
  $("token-show").textContent = visible ? "🙈 Hide" : "👁 Show";
  $("token-show").setAttribute("aria-pressed", visible ? "true" : "false");
}
$("token-show").addEventListener("click", () => showToken($("token").type === "password"));
$("place").value = localStorage.getItem("plant.place") ?? "outdoor";
$("debug-note").hidden = !DEBUG_REQUESTED;

const writeToken = () => localStorage.getItem("plant.writeToken") ?? "";
// Anonymous diagnostics (see /diag.js). Never pass tokens here.
const diag = (event, detail) => window.plantDiag?.track(event, detail);
// Sends at once, so the step is recorded even if the tab crashes right after.
const diagNow = (event, detail) => {
  diag(event, detail);
  window.plantDiag?.flush?.();
};

function setBanner(kind, text) {
  banner.hidden = false;
  banner.className = `banner banner-${kind}`;
  banner.textContent = text;
}

// Always buffered in memory; shown only once debug mode is unlocked. Never logs the token.
function log(message, data) {
  let line = `[${new Date().toLocaleTimeString()}] ${message}`;
  if (data !== undefined) line += ` ${typeof data === "string" ? data : JSON.stringify(data)}`;
  logLines.push(line);
  if (logLines.length > MAX_LOG_LINES) logLines.shift();
  if (debugOn) {
    debugLog.textContent = logLines.join("\n");
    debugLog.scrollTop = debugLog.scrollHeight;
  }
}

function show(lines) {
  statusEl.textContent = "";
  lines.forEach((line, i) => {
    if (i) statusEl.appendChild(document.createElement("br"));
    statusEl.appendChild(document.createTextNode(line));
  });
}

function friendlyError(err) {
  switch (err?.name) {
    case "NotAllowedError":
      return "Camera access was blocked. Allow the camera for this site in your browser settings, then tap Start again.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera was found on this device.";
    case "NotReadableError":
      return "The camera is busy. Close other apps or tabs using it (FaceTime, Zoom, Photo Booth), then try again.";
    case "SecurityError":
      return "The camera only works on a secure https:// page.";
    case "PlainHttp":
      return "This page opened with http://, and browsers only allow the camera on https://. Type the address starting with https://. If the phone then shows a certificate warning, it is too old to trust this site's certificate.";
    case "NoPicture":
      return "The camera turned on but isn't sending a picture. Close other tabs or apps that use the camera, then reload this page.";
    case "NoCameraApi":
      return "This browser can't use the camera. If you opened the link inside another app (QR scanner, chat app), open it in Chrome (Android) or Safari (iPhone) instead.";
    case "TypeError":
      return /fetch|network|load/i.test(err.message)
        ? "Can't reach the relay. Check the internet connection. It will retry automatically."
        : err.message;
    default:
      return err?.message ?? String(err);
  }
}

function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

// 0 = ignored, 1 = green leaf, 2 = yellow/brown
function classify(r, g, b) {
  const { h, s, v } = rgbToHsv(r, g, b);
  if (s < 0.25 || v < 0.2) return 0; // grey, white or too dark
  if (h >= 75 && h <= 165) return 1;
  if (h >= 18 && h < 75) return 2;
  return 0;
}

// Counts green vs yellow/brown pixels in a downscaled copy of the current frame.
function analyseFrame() {
  if (video.readyState < 2 || !video.videoWidth) {
    const err = new Error("The camera is on but has not sent a picture yet. Wait a few seconds.");
    err.name = "NoFrame";
    throw err;
  }
  const started = performance.now();
  // Only the area inside the on-screen frame is counted (frame.js). "Full" = whole picture.
  const area = window.plantFrame ? window.plantFrame.getSourceRect(video.videoWidth, video.videoHeight) : null;
  const cropped = Boolean(area && !area.full);
  let sampleW = SAMPLE_W;
  let sampleH = SAMPLE_H;
  if (cropped) {
    // Keep about the same number of sampled pixels whatever shape the frame has.
    const aspect = area.sw / area.sh;
    sampleW = Math.max(24, Math.round(Math.sqrt(SAMPLE_W * SAMPLE_H * aspect)));
    sampleH = Math.max(24, Math.round(sampleW / aspect));
  }
  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (cropped) ctx.drawImage(video, area.sx, area.sy, area.sw, area.sh, 0, 0, sampleW, sampleH);
  else ctx.drawImage(video, 0, 0, sampleW, sampleH);
  const frame = ctx.getImageData(0, 0, sampleW, sampleH);
  const { data } = frame;
  if (debugOn) {
    debugCanvas.width = sampleW;
    debugCanvas.height = sampleH;
  }

  let green = 0;
  let brown = 0;
  for (let i = 0; i < data.length; i += 4) {
    const kind = classify(data[i], data[i + 1], data[i + 2]);
    if (kind === 1) green++;
    else if (kind === 2) brown++;
    if (debugOn) {
      if (kind === 1) { data[i] = 60; data[i + 1] = 200; data[i + 2] = 90; }
      else if (kind === 2) { data[i] = 230; data[i + 1] = 160; data[i + 2] = 40; }
      else { const grey = (data[i] + data[i + 1] + data[i + 2]) / 9; data[i] = data[i + 1] = data[i + 2] = grey; }
    }
  }
  if (debugOn) debugCanvas.getContext("2d").putImageData(frame, 0, 0);

  const total = sampleW * sampleH;
  const greenPct = (green / total) * 100;
  const brownPct = (brown / total) * 100;
  const plantPct = greenPct + brownPct;
  const result = {
    green_pct: Math.round(greenPct),
    brown_pct: Math.round(brownPct),
    leaf_health: plantPct >= MIN_PLANT_PCT ? Math.round((greenPct / plantPct) * 100) : null,
  };
  const ms = Math.round(performance.now() - started);
  log(
    `analysed ${video.videoWidth}x${video.videoHeight} frame in ${ms} ms` +
      (cropped ? ` (frame ${area.mode}: ${Math.round(area.sw)}x${Math.round(area.sh)} px)` : " (whole picture)"),
    result
  );
  if (debugOn) {
    debugNumbers.textContent =
      `green ${result.green_pct}% · yellow/brown ${result.brown_pct}% · ignored ${100 - result.green_pct - result.brown_pct}%` +
      (result.leaf_health === null ? " · no plant detected" : ` · leaves ${result.leaf_health}% green`);
  }
  return result;
}

function getPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, { maximumAge: 3_600_000, timeout: 15_000 });
  });
}

// Outdoor only. Coordinates are rounded to ~1 km and go only to Open-Meteo, never to the relay.
async function getWeather() {
  let coords = JSON.parse(localStorage.getItem("plant.coords") ?? "null");
  if (!coords) {
    log("asking for location (first time only)");
    const pos = await getPosition();
    coords = {
      lat: Math.round(pos.coords.latitude * 100) / 100,
      lon: Math.round(pos.coords.longitude * 100) / 100,
    };
    localStorage.setItem("plant.coords", JSON.stringify(coords));
  }
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${coords.lat}&longitude=${coords.lon}` +
    "&current=temperature_2m,relative_humidity_2m";
  const res = await fetch(url);
  if (!res.ok) throw new Error(`weather ${res.status}`);
  const body = await res.json();
  const weather = {
    temp_c: body.current.temperature_2m,
    humidity_rh: body.current.relative_humidity_2m,
  };
  log("weather", weather);
  return weather;
}

/** { level: 0-100, charging: true/false } or null when the browser can't tell. */
async function getBattery() {
  if (!navigator.getBattery) return null;
  try {
    const b = await navigator.getBattery();
    return { level: Math.round(b.level * 100), charging: Boolean(b.charging) };
  } catch {
    return null;
  }
}

async function buildPayload() {
  const lines = [];
  const vision = analyseFrame();
  const payload = { source: "phone", ...vision };

  if (vision.leaf_health === null) lines.push("No plant in view. Aim at the leaves.");
  else lines.push(`Leaves: ${vision.leaf_health}% green (${vision.green_pct}% green, ${vision.brown_pct}% yellow/brown)`);

  if (place === "outdoor") {
    try {
      Object.assign(payload, await getWeather());
      lines.push(`Weather: ${payload.temp_c}°C, ${payload.humidity_rh}% humidity`);
    } catch (err) {
      log("weather failed", err.message);
      diag("weather_failed", err.message);
      lines.push(`Weather unavailable (${err.message})`);
    }
  }
  const battery = await getBattery();
  if (battery !== null) {
    payload.battery = battery.level;
    payload.charging = battery.charging ? 1 : 0;
  }
  return { payload, lines };
}

async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${writeToken()}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function cycle() {
  const lines = [];
  try {
    const built = await buildPayload();
    lines.push(...built.lines);
    log("sending", built.payload);
    const { status, data } = await post("/api/ingest", built.payload);
    log(`relay answered ${status}`, data ?? "(no body)");
    diag("send", { status, reason: data?.reason ?? data?.error ?? "", leaf: built.payload.leaf_health ?? null });
    const time = new Date().toLocaleTimeString();

    if (status === 200) {
      lines.push(`Sent at ${time}.`);
      if (!connected) {
        connected = true;
        setBanner("ok", `✓ Camera connected! First reading sent at ${time}. The dashboard shows it within 30 seconds.`);
      } else {
        setBanner("ok", `✓ Camera connected · last reading sent at ${time}`);
      }
    } else if (status === 401) {
      lines.push("Sent: rejected.");
      setBanner("err", "The relay rejected the write token. Tap Stop and enter it again.");
    } else if (status === 429) {
      lines.push("Sent: too soon, will retry next round.");
      if (!connected) {
        setBanner("info", `The camera works. The relay wants a gap between readings, so it will send in ${Math.round(SEND_EVERY_MS / 60000)} min.`);
      }
    } else if (status === 400) {
      lines.push("Sent: refused.");
      setBanner("err", `The relay refused the data: ${data?.reason ?? "invalid payload"}`);
    } else {
      lines.push(`Sent: failed (${status}).`);
      setBanner("err", `Relay error ${status}. It will retry automatically.`);
    }
  } catch (err) {
    log(`error: ${err.name}`, err.message);
    diag("cycle_error", { name: err.name, msg: err.message });
    lines.push(`Error: ${err.message}`);
    setBanner("err", friendlyError(err));
  }
  if (nextAutoPhotoAt) {
    const at = new Date(nextAutoPhotoAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    lines.push(`Next update${autoPhoto ? " (reading + photo)" : ""} at ${at}.`);
  }
  show(lines);
}

// ---- Keeping the phone awake ----
// New browsers: the Wake Lock API. Old ones (seen: Chrome 60, Android 6) have none, but
// Android Chrome keeps the screen on while a video with a sound track is playing, so we
// loop a 2 KB silent video. It must first be started by a tap.
const HAS_WAKE_LOCK = "wakeLock" in navigator;
const keepAwakeVideo = document.createElement("video");
keepAwakeVideo.src = "./keepawake.mp4";
keepAwakeVideo.loop = true;
keepAwakeVideo.setAttribute("playsinline", "");
keepAwakeVideo.setAttribute("aria-hidden", "true");
keepAwakeVideo.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0.01;pointer-events:none";
document.body.appendChild(keepAwakeVideo);
let keepAwakeVideoState = "";

function startKeepAwakeVideo() {
  if (!stream && keepAwakeVideoState) return;
  const report = (state) => {
    if (state !== keepAwakeVideoState) diag("keepawake_video", state);
    keepAwakeVideoState = state;
  };
  try {
    const p = keepAwakeVideo.play();
    if (p && typeof p.then === "function") p.then(() => report("playing"), (err) => report(`blocked: ${err.name}`));
    else report("playing");
  } catch (err) {
    report(`failed: ${err.name}`);
  }
}
// If the browser blocked it (no tap at that moment), the next tap anywhere starts it.
document.addEventListener("click", () => {
  if (stream && !HAS_WAKE_LOCK && keepAwakeVideo.paused) startKeepAwakeVideo();
});

async function keepAwake() {
  if (HAS_WAKE_LOCK) {
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      log("screen wake lock on");
      diag("wakelock", "on");
      return;
    } catch (err) {
      wakeLock = null;
      log("wake lock refused", err.message);
      diag("wakelock", { refused: err.message });
    }
  } else {
    diag("wakelock", "unsupported");
  }
  log("using the keep-awake video");
  startKeepAwakeVideo();
}

// ---- Coming back after the phone went idle ----
const IDLE_NOTICE_MS = 60_000;
let hiddenAt = 0;

async function resumeAfterIdle() {
  const idleMs = hiddenAt ? Date.now() - hiddenAt : 0;
  hiddenAt = 0;
  const track = stream && stream.getVideoTracks()[0];
  const cameraDead = !track || track.readyState === "ended" || video.paused || video.readyState < 2;
  diagNow("resume", { idle_s: Math.round(idleMs / 1000), cameraDead });
  if (cameraDead && !(await restartCamera("after idle"))) {
    setBanner("err", "The camera did not come back after the phone went idle. Tap Stop, then Start again.");
    return;
  }
  await keepAwake();
  // Catch up on an hourly update missed while asleep, then restart the timer from now.
  if (nextAutoPhotoAt && Date.now() >= nextAutoPhotoAt) {
    clearAutoPhotos();
    autoPhotoTick();
    autoPhotoTimer = setInterval(autoPhotoTick, AUTO_PHOTO_MS);
  }
  if (idleMs >= IDLE_NOTICE_MS) {
    setBanner(
      "info",
      `The phone went idle for ${Math.round(idleMs / 60000)} min, so readings paused. It has resumed. To stop this: Settings → Developer options → Stay awake (keeps the screen on while charging).`
    );
  }
}

document.addEventListener("visibilitychange", () => {
  log(`page ${document.visibilityState}${document.visibilityState === "hidden" ? " (browser may pause the camera and timers)" : ""}`);
  if (!stream) return;
  diag("visibility", document.visibilityState);
  if (document.visibilityState === "hidden") hiddenAt = Date.now();
  else resumeAfterIdle();
});

const CAMERA_CONSTRAINTS = {
  video: { facingMode: { ideal: "environment" }, width: { ideal: 640 } },
  audio: false,
};

function watchTrackEnd(track) {
  track.addEventListener("ended", () => {
    log("camera track ended");
    diag("camera_ended");
    setBanner("err", "The camera stopped (unplugged or taken by another app). Tap Stop, then Start again.");
  });
}

async function start() {
  // Plain http:// is refused, except on this computer for local testing (a secure context).
  if (location.protocol === "http:" && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const err = new Error("page opened with http://");
    err.name = "PlainHttp";
    throw err;
  }
  if (!window.isSecureContext) {
    const err = new Error("camera API unavailable");
    err.name = "SecurityError";
    throw err;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    const err = new Error("This browser can't use the camera.");
    err.name = "NoCameraApi";
    throw err;
  }
  log("requesting camera");
  diag("camera_request");
  // The browser's permission prompt can sit unnoticed, so say what we are waiting for.
  setBanner("info", "Waiting for camera permission. Tap Allow in the browser prompt.");
  const slowPrompt = setTimeout(() => {
    log("still waiting for camera permission");
    diag("permission_slow", "no answer after 15 s");
    setBanner(
      "info",
      "Still waiting for the camera. If you don't see a prompt, tap the icon next to the address bar and allow the camera. If it's allowed, another tab or app may be using the camera: close it, then reload this page."
    );
  }, 15_000);
  try {
    stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
  } finally {
    clearTimeout(slowPrompt);
  }
  const track = stream.getVideoTracks()[0];
  // getSettings() only exists from Chrome 59; older phones still work without it.
  const settings = typeof track.getSettings === "function" ? track.getSettings() : {};
  log("camera on", { device: track.label || "(unnamed)", width: settings.width, height: settings.height, facing: settings.facingMode ?? "n/a" });
  // No camera name in diagnostics, only its picture size, direction and flash support.
  diag("camera_on", { w: settings.width, h: settings.height, facing: settings.facingMode ?? "n/a", torch: torchSupported(track) });
  reportPhotoFlash(track);
  watchTrackEnd(track);

  video.srcObject = stream;
  setBanner("info", "Camera allowed. Starting the picture…");
  // play() can hang forever when another tab or app holds the camera.
  let playTimer;
  try {
    await Promise.race([
      video.play(),
      new Promise((_, reject) => {
        playTimer = setTimeout(() => {
          const err = new Error("The camera turned on but sent no picture.");
          err.name = "NoPicture";
          reject(err);
        }, 10_000);
      }),
    ]);
  } finally {
    clearTimeout(playTimer);
  }
  await keepAwake();
  setup.hidden = true;
  running.hidden = false;
  document.body.classList.add("is-running");
  if (window.plantFrame) window.plantFrame.refresh(); // the preview only has a size once it is shown
  setBanner("info", "Camera is on. Sending the first reading…");
  show(["Warming up the camera…"]);
  scheduleAutoPhotos(); // first update after 10 s (exposure settles), then hourly
}

function stop() {
  clearInterval(timer);
  timer = null;
  clearAutoPhotos();
  keepAwakeVideo.pause();
  keepAwakeVideoState = "";
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  if (wakeLock) wakeLock.release().catch(() => {});
  wakeLock = null;
  video.srcObject = null;
  connected = false;
  banner.hidden = true;
  running.hidden = true;
  setup.hidden = false;
  document.body.classList.remove("is-running");
  log("stopped");
}

async function unlockDebug() {
  try {
    const { status, data } = await post("/api/debug");
    diag("debug_unlock", status);
    if (status !== 200) {
      // No banner: a wrong token is reported by the first send, and this must not
      // hide the "waiting for camera permission" message.
      log(`debug locked (relay answered ${status})`);
      return;
    }
    debugOn = true;
    debugPanel.hidden = false;
    log("debug unlocked", { stored: data.stored, next_write_in_s: data.next_write_in_s });
  } catch (err) {
    log("debug unlock failed", err.message);
  }
}

setup.addEventListener("submit", async (e) => {
  e.preventDefault();
  // Must start inside the tap itself, before any await, or old browsers block it.
  if (!HAS_WAKE_LOCK) startKeepAwakeVideo();
  localStorage.setItem("plant.writeToken", $("token").value.trim());
  showToken(false);
  place = $("place").value;
  localStorage.setItem("plant.place", place);
  autoPhoto = $("auto-photo").checked;
  localStorage.setItem("plant.autoPhoto", autoPhoto ? "on" : "off");
  log(`starting (${place}, automatic photos ${autoPhoto ? "on" : "off"})`);
  diag("start", { place, debug: DEBUG_REQUESTED, autoPhoto });
  // Ask for the camera straight away, while the tap still counts as a user gesture
  // (some phone browsers require that). Debug unlocks in parallel.
  const debugReady = DEBUG_REQUESTED && !debugOn ? unlockDebug() : Promise.resolve();
  try {
    await start();
  } catch (err) {
    log(`camera failed: ${err.name}`, err.message);
    diag("camera_failed", { name: err.name, msg: err.message });
    stop();
    setBanner("err", friendlyError(err));
  }
  await debugReady;
});

$("stop").addEventListener("click", stop);

// ---- Plant name and planting date (shown as the growth stage on the dashboard) ----
$("plant-name").value = localStorage.getItem("plant.name") ?? "";
$("plant-date").value = localStorage.getItem("plant.planted") ?? "";
$("plant-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = $("plant-status");
  const token = writeToken() || $("token").value.trim();
  const name = $("plant-name").value.trim();
  const planted = $("plant-date").value.trim();
  if (!token) {
    status.textContent = "Enter the write token above first.";
    return;
  }
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(planted)) {
    status.textContent = "Enter a name and the planting date (YYYY-MM-DD).";
    return;
  }
  $("plant-save").disabled = true;
  status.textContent = "Saving…";
  try {
    const res = await fetch("/api/plant", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, planted }),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    diag("plant_saved", { status: res.status, reason: data?.reason ?? data?.error ?? "" });
    if (res.status === 200) {
      localStorage.setItem("plant.name", name);
      localStorage.setItem("plant.planted", planted);
      status.textContent = `✓ Saved. The dashboard now shows "${name}", planted ${planted}.`;
    } else if (res.status === 401) {
      status.textContent = "The relay rejected the write token.";
    } else {
      status.textContent = `Not saved: ${data?.reason ?? data?.error ?? `relay error ${res.status}`}.`;
    }
  } catch (err) {
    status.textContent = friendlyError(err);
  } finally {
    $("plant-save").disabled = false;
  }
});

// Photos: manual (tap twice) and, if the box is ticked, one automatic photo per hour.
// Cloudflare reads the thermometer in each photo; photos are deleted after 24 hours.
const PHOTO_MAX_SIDE = 1280; // long side of the uploaded photo
const PHOTO_MAX_UPLOAD = 290 * 1024; // relay accepts up to 300 KB
const STILL_TARGET_WIDTH = 1600; // camera still size requested (then scaled to 1280)
const AUTO_PHOTO_MS = SEND_EVERY_MS; // 24 photos a day, well inside the 50/day reading cap
const AUTO_PHOTO_FIRST_MS = 10 * 1000;
let autoPhoto = localStorage.getItem("plant.autoPhoto") !== "off";
// Off unless the user ticks it: on some older phones (seen: Chrome 60, Android 6) the light
// stays on even after the camera is closed, and a web page cannot switch it off.
let useFlash = localStorage.getItem("plant.flash") === "on";
$("use-flash").checked = useFlash;
$("use-flash").addEventListener("change", () => {
  useFlash = $("use-flash").checked;
  localStorage.setItem("plant.flash", useFlash ? "on" : "off");
  diag("flash_setting", useFlash ? "on" : "off");
});
$("light-off").addEventListener("click", lightOffByHand);
$("flash-test").addEventListener("click", testFlash);
let autoPhotoFirst = null;
let autoPhotoTimer = null;
let nextAutoPhotoAt = 0;
let photoBusy = false;
$("auto-photo").checked = autoPhoto;

function scheduleAutoPhotos() {
  clearAutoPhotos();
  nextAutoPhotoAt = Date.now() + AUTO_PHOTO_FIRST_MS;
  autoPhotoFirst = setTimeout(() => {
    autoPhotoTick();
    autoPhotoTimer = setInterval(autoPhotoTick, AUTO_PHOTO_MS);
  }, AUTO_PHOTO_FIRST_MS);
  log(`hourly updates: first at ${new Date(nextAutoPhotoAt).toLocaleTimeString()}, photos ${autoPhoto ? "on" : "off"}`);
}

// One hourly update: leaf reading first, then (if ticked) a photo for the thermometer.
async function autoPhotoTick() {
  nextAutoPhotoAt = Date.now() + AUTO_PHOTO_MS;
  await cycle();
  if (autoPhoto) await sendPhoto("auto");
}

// ---- Automatic flash for photos (never for the 3-minute leaf readings) ----
const DARK_BRIGHTNESS = 100; // average brightness 0-255; below this the flash is used

function torchSupported(track) {
  try {
    const caps = typeof track.getCapabilities === "function" ? track.getCapabilities() : {};
    return Boolean(caps && caps.torch);
  } catch {
    return false;
  }
}

async function setTorch(on) {
  const track = stream && stream.getVideoTracks()[0];
  if (!track || !torchSupported(track)) return false;
  try {
    await track.applyConstraints({ advanced: [{ torch: on }] });
    return true;
  } catch (err) {
    log(`flash ${on ? "on" : "off"} failed`, err.message);
    return false;
  }
}


// Manual "light off": restarting the camera always turns the light off.
async function lightOffByHand() {
  if (!stream) return;
  diagNow("light_off_tap");
  setBanner("info", "Turning the light off…");
  await setTorch(false);
  const restarted = await restartCamera("light off button");
  setBanner(
    restarted ? "info" : "err",
    "Camera restarted to turn the light off. If it is still on, this phone keeps it on by itself: tap Stop, close Chrome, or toggle Flashlight in the quick settings (swipe down from the top)."
  );
}


// Stops and reopens the camera. Permission is already granted, so no new prompt.
async function restartCamera(reason) {
  try {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
    watchTrackEnd(stream.getVideoTracks()[0]);
    video.srcObject = stream;
    await video.play();
    diagNow("camera_restarted", reason);
    return true;
  } catch (err) {
    diagNow("camera_restart_failed", { reason, name: err.name, msg: err.message });
    return false;
  }
}

// ---- Real photo flash (ImageCapture API, Chrome 59+) ----
const STILL_TIMEOUT_MS = 15_000;

function withTimeout(promise, ms, what) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      const err = new Error(`${what} took too long`);
      err.name = "Timeout";
      reject(err);
    }, ms);
    promise.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}

/**
 * Reads a JPEG's EXIF orientation (0, 90, 180 or 270 degrees clockwise) and its stored
 * pixel size (from the SOF frame header), without decoding the image.
 */
// Blob.arrayBuffer() only exists from Chrome 76; FileReader works on older phones (seen: Chrome 60).
function blobToArrayBuffer(blob) {
  if (typeof blob.arrayBuffer === "function") return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Could not read the photo."));
    reader.readAsArrayBuffer(blob);
  });
}

async function jpegInfo(blob) {
  const info = { rotate: 0, width: 0, height: 0 };
  const buf = new DataView(await blobToArrayBuffer(blob.slice(0, 256 * 1024)));
  if (buf.byteLength < 4 || buf.getUint16(0) !== 0xffd8) return info;
  let offset = 2;
  while (offset + 4 <= buf.byteLength) {
    const marker = buf.getUint16(offset);
    if ((marker & 0xff00) !== 0xff00) break;
    const size = buf.getUint16(offset + 2);
    if (marker === 0xffe1 && offset + 10 <= buf.byteLength && buf.getUint32(offset + 4) === 0x45786966) {
      const tiff = offset + 10; // after "Exif\0\0"
      const little = buf.getUint16(tiff) === 0x4949;
      const ifd = tiff + buf.getUint32(tiff + 4, little);
      if (ifd + 2 <= buf.byteLength) {
        const count = buf.getUint16(ifd, little);
        for (let i = 0; i < count; i++) {
          const entry = ifd + 2 + i * 12;
          if (entry + 12 > buf.byteLength) break;
          if (buf.getUint16(entry, little) === 0x0112) {
            const o = buf.getUint16(entry + 8, little);
            info.rotate = o === 6 ? 90 : o === 3 ? 180 : o === 8 ? 270 : 0;
          }
        }
      }
    }
    // SOF0..SOF15 (except DHT C4, JPG C8, DAC CC): height and width of the stored pixels.
    if (marker >= 0xffc0 && marker <= 0xffcf && marker !== 0xffc4 && marker !== 0xffc8 && marker !== 0xffcc) {
      if (offset + 9 <= buf.byteLength) {
        info.height = buf.getUint16(offset + 5);
        info.width = buf.getUint16(offset + 7);
      }
      break;
    }
    offset += 2 + size;
  }
  return info;
}

// Newer browsers (Chrome 81+) already straighten photos from their EXIF tag when decoding;
// older ones (like Chrome 60) do not. Used only when the pixel size can't tell us.
const DECODER_APPLIES_ORIENTATION =
  typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("image-orientation", "from-image");

function decodeImage(blob) {
  if (typeof createImageBitmap === "function") return createImageBitmap(blob);
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read the flash photo.")); };
    img.src = url;
  });
}

/**
 * Takes one real still photo with the camera (ImageCapture, Chrome 59+), at about
 * STILL_TARGET_WIDTH, with the camera's own flash if `withFlash`. Returns
 * { image, width, height, rotate, flashUsed }, or null when this browser can't take stills.
 */
async function captureStill(withFlash) {
  if (typeof window.ImageCapture !== "function") return null;
  const track = stream && stream.getVideoTracks()[0];
  if (!track) return null;
  const capture = new window.ImageCapture(track);
  const caps = await withTimeout(capture.getPhotoCapabilities(), STILL_TIMEOUT_MS, "Checking the camera");
  const modes = (caps && caps.fillLightMode) || [];
  const settings = {};
  let flashUsed = false;
  if (withFlash && modes.indexOf("flash") !== -1) {
    settings.fillLightMode = "flash";
    flashUsed = true;
  } else if (modes.indexOf("off") !== -1) {
    settings.fillLightMode = "off";
  }
  const range = caps && caps.imageWidth;
  if (range && range.max) {
    const min = range.min || 1;
    const step = range.step || 1;
    const target = Math.min(range.max, Math.max(min, STILL_TARGET_WIDTH));
    settings.imageWidth = Math.min(range.max, min + Math.round((target - min) / step) * step);
  }
  const blob = await withTimeout(capture.takePhoto(settings), STILL_TIMEOUT_MS, "The photo");
  const info = await jpegInfo(blob);
  const image = await decodeImage(blob);
  const width = image.width || image.naturalWidth;
  const height = image.height || image.naturalHeight;
  // Rotate only if the browser has not already done it while decoding.
  let rotate = info.rotate;
  if ((rotate === 90 || rotate === 270) && info.width && width === info.height && height === info.width) rotate = 0;
  else if (rotate === 180 && DECODER_APPLIES_ORIENTATION) rotate = 0;
  diagNow("still", { w: width, h: height, asked: settings.imageWidth || null, flash: flashUsed, exif: info.rotate, rotate, kb: Math.round(blob.size / 1024) });
  return { image, width, height, rotate, flashUsed };
}

/** JPEG under PHOTO_MAX_UPLOAD: lowers the quality first, then the size. */
async function encodeForUpload(canvas) {
  const toBlob = (c, q) =>
    new Promise((resolve, reject) => {
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make a photo."))), "image/jpeg", q);
    });
  let c = canvas;
  for (let round = 0; round < 3; round++) {
    for (const q of [0.82, 0.72, 0.62, 0.52]) {
      const blob = await toBlob(c, q);
      if (blob.size <= PHOTO_MAX_UPLOAD) return { blob, width: c.width, height: c.height, quality: q };
    }
    const smaller = document.createElement("canvas");
    smaller.width = Math.round(c.width * 0.75);
    smaller.height = Math.round(c.height * 0.75);
    smaller.getContext("2d").drawImage(c, 0, 0, smaller.width, smaller.height);
    c = smaller;
  }
  const blob = await toBlob(c, 0.5);
  return { blob, width: c.width, height: c.height, quality: 0.5 };
}

/** Reports once, at camera start, whether this phone offers a camera photo flash. */
function reportPhotoFlash(track) {
  if (typeof window.ImageCapture !== "function") {
    diag("photo_caps", "no ImageCapture");
    return;
  }
  try {
    withTimeout(new window.ImageCapture(track).getPhotoCapabilities(), STILL_TIMEOUT_MS, "Checking the flash").then(
      (caps) => diag("photo_caps", { fillLight: (caps && caps.fillLightMode) || [], width: caps && caps.imageWidth ? [caps.imageWidth.min, caps.imageWidth.max] : null }),
      (err) => diag("photo_caps", { error: err.name })
    );
  } catch (err) {
    diag("photo_caps", { error: err.name });
  }
}

/** "Test the flash" button: one flash photo now, shown as a result only. Nothing is sent. */
async function testFlash() {
  if (!stream || photoBusy) return;
  photoBusy = true;
  diagNow("flash_test_tap");
  setBanner("info", "Testing the camera flash…");
  try {
    const still = await captureStill(true);
    if (!still || !still.flashUsed) {
      diagNow("flash_test", "unsupported");
      setBanner("info", "This phone's browser has no camera photo flash, so dark photos are taken without one. A lamp near the thermometer helps.");
    } else {
      diagNow("flash_test", { ok: true, w: still.width, h: still.height, rotate: still.rotate });
      if (typeof still.image.close === "function") still.image.close();
      setBanner("ok", "✓ The camera took a photo with its flash. Did the light flash once and then go off? (This test photo is not sent.)");
    }
  } catch (err) {
    diagNow("flash_test", { failed: err.name, msg: err.message });
    setBanner("err", `The flash test failed: ${friendlyError(err)}`);
  } finally {
    photoBusy = false;
  }
}

/** Average brightness (0-255) of the current camera picture. */
function frameBrightness() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 24;
  const ctx = c.getContext("2d");
  ctx.drawImage(video, 0, 0, c.width, c.height);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return Math.round(sum / (data.length / 4));
}

function clearAutoPhotos() {
  clearTimeout(autoPhotoFirst);
  clearInterval(autoPhotoTimer);
  autoPhotoFirst = null;
  autoPhotoTimer = null;
  nextAutoPhotoAt = 0;
}
const PHOTO_LABEL = "📷 Send photo";
const PHOTO_CONFIRM_MS = 5000;
let photoArmedUntil = 0;
let photoArmTimer = null;

// Confirm with a second tap instead of window.confirm(): some phone browsers
// (seen: Chrome 60 on Android 6) silently answer "Cancel" without showing the box.
function photoTap() {
  diagNow("photo_tap", { camera: Boolean(stream), armed: Date.now() < photoArmedUntil });
  if (!stream) return;
  const button = $("photo");
  if (Date.now() >= photoArmedUntil) {
    photoArmedUntil = Date.now() + PHOTO_CONFIRM_MS;
    button.textContent = "Tap again to send";
    clearTimeout(photoArmTimer);
    photoArmTimer = setTimeout(() => {
      photoArmedUntil = 0;
      button.textContent = PHOTO_LABEL;
    }, PHOTO_CONFIRM_MS);
    return;
  }
  photoArmedUntil = 0;
  clearTimeout(photoArmTimer);
  button.textContent = PHOTO_LABEL;
  diagNow("photo_confirmed");
  sendPhoto("manual");
}

async function sendPhoto(trigger) {
  if (!stream || photoBusy) return;
  photoBusy = true;
  const label = trigger === "auto" ? "Automatic photo" : "Photo";
  const button = $("photo");
  button.disabled = true;
  let flash = "not needed";
  try {
    if (video.readyState < 2 || !video.videoWidth) {
      const err = new Error("The camera has not sent a picture yet. Wait a few seconds.");
      err.name = "NoFrame";
      throw err;
    }
    // Every photo is a real still from the camera, taken with the camera's own flash
    // only when the picture is dark and the flash is ticked. The flashlight ("torch")
    // mode is never used: on some phones it stayed on. If stills don't work, the photo
    // is cut from the live preview instead (smaller).
    const brightness = frameBrightness();
    const dark = brightness < DARK_BRIGHTNESS;
    const wantFlash = dark && useFlash;
    flash = !dark ? "not needed" : useFlash ? "unsupported" : "disabled";
    let still = null; // { image, width, height, rotate, flashUsed }
    if (wantFlash) setBanner("info", `${label}: dark picture, taking it with the camera flash…`);
    try {
      still = await captureStill(wantFlash);
      if (wantFlash && still && still.flashUsed) flash = "camera flash";
    } catch (err) {
      if (wantFlash) flash = "failed";
      diagNow("still_error", { name: err.name, msg: err.message });
    }
    const quarterTurn = still ? still.rotate % 180 !== 0 : false;
    const srcW = still ? (quarterTurn ? still.height : still.width) : video.videoWidth;
    const srcH = still ? (quarterTurn ? still.width : still.height) : video.videoHeight;
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(srcW, srcH));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(srcW * scale);
    canvas.height = Math.round(srcH * scale);
    diagNow("photo_encoding", { w: canvas.width, h: canvas.height, src: `${srcW}x${srcH}`, brightness, flash, rotate: still ? still.rotate : 0 });
    const ctx = canvas.getContext("2d");
    if (still) {
      // Straighten using the photo's own orientation tag, then scale down.
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((still.rotate * Math.PI) / 180);
      const dw = (quarterTurn ? canvas.height : canvas.width);
      const dh = (quarterTurn ? canvas.width : canvas.height);
      ctx.drawImage(still.image, -dw / 2, -dh / 2, dw, dh);
      if (typeof still.image.close === "function") still.image.close();
    } else {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
    const encoded = await encodeForUpload(canvas);
    const blob = encoded.blob;
    const kb = Math.round(blob.size / 1024);
    diagNow("photo_encoded", { kb, trigger, w: encoded.width, h: encoded.height, q: encoded.quality, still: Boolean(still) });
    setBanner("info", `Sending ${label.toLowerCase()} (${kb} KB)…`);
    const res = await fetch("/api/photo", {
      method: "POST",
      headers: { "content-type": "image/jpeg", authorization: `Bearer ${writeToken()}` },
      body: blob,
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    log(`photo: relay answered ${res.status}`, data ?? "(no body)");
    const reading = data?.reading ?? {};
    diag("photo", { status: res.status, trigger, flash, kb, w: canvas.width, h: canvas.height, read: reading.status ?? "" });

    if (res.status === 200) {
      let readText;
      if (reading.status === "ok") {
        readText = `Read from the display: ${reading.temp_c} °C, ${reading.humidity_rh} %. Sent to the dashboard.`;
      } else if (reading.status === "partial") {
        readText = `Only part of the display was read (${reading.temp_c ?? "?"} °C, ${reading.humidity_rh ?? "?"} %), so nothing was saved. Try a closer, sharper photo.`;
      } else if (reading.status === "unconfirmed") {
        const was = reading.previous ? ` (last saved ${reading.previous.temp_c} °C, ${reading.previous.humidity_rh} %)` : "";
        readText = `Read ${reading.temp_c} °C, ${reading.humidity_rh} %, a big jump${was}, and a second check didn't agree, so it wasn't saved. Send another photo to confirm.`;
      } else if (reading.status === "daily limit") {
        readText = "Reading the display is paused until tomorrow (daily limit).";
      } else {
        readText = "The numbers on the display could not be read. Hold it close, in good light, and try again.";
      }
      if (flash === "disabled") {
        readText += " The picture was dark and the flash is turned off.";
      }
      if (flash === "unsupported") {
        readText += " The picture was dark, and this phone's browser can't turn on the flash: put a lamp near the thermometer.";
      }
      setBanner(reading.status === "ok" ? "ok" : "info", `✓ ${label} sent (${kb} KB). ${readText}`);
    } else if (res.status === 401) {
      setBanner("err", `The relay rejected the write token, so the ${label.toLowerCase()} was not sent.`);
    } else if (res.status === 429) {
      const wait = data?.retry_after_s ?? 60;
      if (trigger === "auto") {
        // A manual photo was just sent; try the automatic one again once the minute is up.
        setTimeout(() => sendPhoto("auto"), (wait + 2) * 1000);
        setBanner("info", `Automatic photo waits ${wait} seconds (a photo was just sent).`);
      } else {
        setBanner("info", `Wait ${wait} seconds before sending another photo.`);
      }
    } else {
      setBanner("err", `The ${label.toLowerCase()} was not sent: ${data?.error ?? `relay error ${res.status}`}.`);
    }
  } catch (err) {
    log(`photo error: ${err.name}`, err.message);
    diag("photo_error", { name: err.name, msg: err.message, trigger });
    setBanner("err", friendlyError(err));
  } finally {
    photoBusy = false;
    button.disabled = false;
  }
}
$("photo").addEventListener("click", photoTap);

// Debug buttons (panel is hidden until unlocked).
$("dbg-check").addEventListener("click", async () => {
  try {
    const { payload } = await buildPayload();
    const { status, data } = await post("/api/debug", payload);
    log(`dry run ${status}`, data?.check ?? data);
  } catch (err) {
    log(`dry run error: ${err.name}`, err.message);
  }
});
$("dbg-send").addEventListener("click", () => {
  log("manual send");
  cycle();
});
$("dbg-status").addEventListener("click", async () => {
  try {
    const { status, data } = await post("/api/debug");
    log(`relay status ${status}`, data ? { stored: data.stored, next_write_in_s: data.next_write_in_s } : "(no body)");
  } catch (err) {
    log("relay status error", err.message);
  }
});
$("dbg-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(logLines.join("\n"));
    log("log copied to clipboard");
  } catch (err) {
    log("copy failed", err.message);
  }
});

// Tells compat.js that this script loaded and started correctly.
window.plantPhoneReady = true;
