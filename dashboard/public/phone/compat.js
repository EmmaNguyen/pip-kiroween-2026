// Plain ES5 on purpose, so it runs on very old phone browsers (e.g. Chrome 54 on Android 6).
// Loads before the other scripts. If phone.js fails to start, it explains that on the page,
// stops the form from just reloading, and reports the error to /api/diag.
(function () {
  "use strict";
  var errors = [];

  window.addEventListener("error", function (e) {
    if (errors.length < 3) {
      var file = String(e.filename || "").split("/").pop();
      errors.push(String(e.message || "error").slice(0, 120) + " @" + file + ":" + (e.lineno || 0));
    }
  });

  function pick(re) {
    var m = navigator.userAgent.match(re);
    return m ? m[1] : "";
  }

  function report() {
    if (/(^|[?#&])nodiag\b/.test(location.search + location.hash)) return;
    if (!window.JSON || !navigator.sendBeacon || !window.Blob) return;
    var body = JSON.stringify({
      s: "compat-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
      p: "phone",
      dev: {
        os: /Android/.test(navigator.userAgent) ? "Android" : /iPhone|iPad/.test(navigator.userAgent) ? "iOS" : "other",
        osv: pick(/Android ([\d.]+)/) || pick(/OS (\d+)_/),
        browser: pick(/Chrome\/(\d+)/) ? "Chrome" : "other",
        bv: pick(/Chrome\/(\d+)/) || pick(/Version\/(\d+)/),
        mobile: /Mobi|Android|iPhone|iPad/.test(navigator.userAgent),
        screen: screen.width + "x" + screen.height,
        secure: window.isSecureContext !== false,
        cameraApi: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
      },
      ev: [{
        e: "script_failed",
        d: (errors.join(" | ") || "phone.js did not start").slice(0, 300),
        t: Math.round(window.performance ? performance.now() : 0)
      }]
    });
    navigator.sendBeacon("/api/diag", new Blob([body], { type: "text/plain" }));
  }

  window.addEventListener("load", function () {
    if (window.plantPhoneReady) return;
    var banner = document.getElementById("banner");
    if (banner) {
      banner.hidden = false;
      banner.className = "banner banner-err";
      banner.textContent =
        "This browser is too old to run the plant camera. Update Chrome from the Play Store, then reload this page.";
    }
    var form = document.getElementById("setup");
    if (form) form.addEventListener("submit", function (ev) { ev.preventDefault(); });
    report();
  });
})();
