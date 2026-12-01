// Anonymous diagnostics for the plant pages.
// Sends: coarse device info (OS, browser, major versions), page steps and errors.
// Never sends: photos, location, tokens, or the full user-agent string.
// Turn off by adding #nodiag (or ?nodiag) to the address.
// Usage: <script src="/diag.js" data-page="phone"></script>, then
//        window.plantDiag.track("event_name", { any: "small detail" })
(() => {
  "use strict";
  const noop = { track() {}, enabled: false };
  if (/(^|[?#&])nodiag\b/.test(location.search + location.hash)) {
    window.plantDiag = noop;
    return;
  }

  const ENDPOINT = "/api/diag";
  const MAX_EVENTS = 60; // per page load, matches the relay cap
  const BATCH = 10;
  const FLUSH_MS = 1500;

  const page = document.currentScript?.dataset.page ?? "unknown";
  const session = crypto.randomUUID ? crypto.randomUUID() : `s${Date.now()}${Math.random().toString(16).slice(2)}`;
  const queue = [];
  let accepted = 0;
  let deviceSent = false;
  let timer = null;
  // Chrome freezes "Android 10" in the user-agent; client hints give the real version.
  let platformVersion = "";
  navigator.userAgentData?.getHighEntropyValues?.(["platformVersion"])
    .then((h) => { platformVersion = h.platformVersion || ""; })
    .catch(() => {});

  function device() {
    const ua = navigator.userAgent;
    const pick = (re) => (ua.match(re) || [])[1] || "";
    const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    let os = "other";
    let osv = "";
    if (/Android/.test(ua)) { os = "Android"; osv = platformVersion || pick(/Android ([\d.]+)/); }
    else if (/iPhone|iPad|iPod/.test(ua) || touchMac) { os = "iOS"; osv = pick(/OS (\d+[_\d]*)/).replace(/_/g, "."); }
    else if (/Mac OS X/.test(ua)) os = "macOS";
    else if (/Windows/.test(ua)) os = "Windows";
    else if (/Linux/.test(ua)) os = "Linux";

    let browser = "other";
    let bv = "";
    if (/EdgA?\/|EdgiOS\//.test(ua)) { browser = "Edge"; bv = pick(/Edg(?:A|iOS)?\/(\d+)/); }
    else if (/SamsungBrowser\//.test(ua)) { browser = "Samsung"; bv = pick(/SamsungBrowser\/(\d+)/); }
    else if (/CriOS\//.test(ua)) { browser = "Chrome iOS"; bv = pick(/CriOS\/(\d+)/); }
    else if (/FxiOS\/|Firefox\//.test(ua)) { browser = "Firefox"; bv = pick(/(?:FxiOS|Firefox)\/(\d+)/); }
    else if (/Chrome\//.test(ua)) { browser = "Chrome"; bv = pick(/Chrome\/(\d+)/); }
    else if (/Safari\//.test(ua)) { browser = "Safari"; bv = pick(/Version\/(\d+)/); }

    // Browsers built into other apps often block the camera.
    let inApp = pick(/(FBAN|FBAV|Instagram|Line\/|Zalo|MicroMessenger|TikTok|Snapchat|GSA\/)/).replace("/", "");
    if (!inApp && /; wv\)/.test(ua)) inApp = "android-webview";
    if (!inApp && os === "iOS" && !/Safari\//.test(ua)) inApp = "ios-webview";

    return {
      os,
      osv: osv.split(".").slice(0, 2).join("."),
      browser,
      bv,
      mobile: /Mobi|Android|iPhone|iPad/.test(ua) || touchMac,
      inApp,
      screen: `${screen.width}x${screen.height}`,
      dpr: Math.round(devicePixelRatio * 100) / 100,
      lang: (navigator.language || "").slice(0, 10),
      secure: isSecureContext,
      cameraApi: Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
      wakeLock: "wakeLock" in navigator,
    };
  }

  function short(detail) {
    if (detail === undefined || detail === null) return "";
    let text;
    try {
      text = typeof detail === "string" ? detail : JSON.stringify(detail);
    } catch {
      text = String(detail);
    }
    // Defence in depth: the pages never pass tokens, but strip anything token-shaped.
    text = text.replace(/Bearer\s+\S+/gi, "Bearer [redacted]").replace(/[A-Fa-f0-9]{32,}/g, "[redacted]");
    return text.slice(0, 300);
  }

  function send(useBeacon) {
    clearTimeout(timer);
    timer = null;
    while (queue.length) {
      const events = queue.splice(0, BATCH);
      const body = { s: session, p: page, ev: events };
      if (!deviceSent) {
        body.dev = device();
        deviceSent = true;
      }
      const text = JSON.stringify(body);
      // text/plain keeps sendBeacon a "simple" request; the relay parses it as JSON.
      if (useBeacon && navigator.sendBeacon) {
        navigator.sendBeacon(ENDPOINT, new Blob([text], { type: "text/plain" }));
      } else {
        fetch(ENDPOINT, { method: "POST", body: text, keepalive: true, headers: { "content-type": "text/plain" } }).catch(() => {});
      }
    }
  }

  function track(event, detail) {
    if (accepted >= MAX_EVENTS) return;
    accepted++;
    const name = String(event).toLowerCase().replace(/[^a-z0-9_:-]/g, "_").slice(0, 40) || "event";
    queue.push({ e: name, d: short(detail), t: Math.round(performance.now()) });
    if (queue.length >= BATCH) send(false);
    else if (!timer) timer = setTimeout(() => send(false), FLUSH_MS);
  }

  window.addEventListener("error", (e) => {
    track("js_error", { msg: e.message, at: `${(e.filename || "").split("/").pop()}:${e.lineno}` });
  });
  window.addEventListener("unhandledrejection", (e) => {
    track("js_rejection", { msg: e.reason?.message ?? String(e.reason) });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send(true);
  });
  window.addEventListener("pagehide", () => send(true));

  // flush() sends queued events right away, before a step that might crash the tab.
  window.plantDiag = { track, flush: () => send(false), enabled: true };
  track("open", { path: location.pathname, from: document.referrer ? new URL(document.referrer).hostname : "" });
})();
