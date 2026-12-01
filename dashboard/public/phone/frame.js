// Resizable analysis frame over the camera preview.
// Only what is inside the frame is checked for leaf colour. Shape presets keep a ratio;
// "Free" lets each corner move on its own; "Full" is the whole picture (the old behaviour).
// Written for old phones: touch + mouse events (no Pointer Events before Chrome 55).
"use strict";

(function () {
  const KEY = "plant.frame";
  const MIN_PX = 64; // smallest frame side on screen
  const RATIOS = { "1:1": 1, "4:3": 4 / 3, "3:4": 3 / 4, "16:9": 16 / 9, "9:16": 9 / 16 };
  const MODES = ["full", "free", "1:1", "4:3", "3:4", "16:9", "9:16"];

  const stage = document.getElementById("stage");
  const video = document.getElementById("preview");
  const frameEl = document.getElementById("frame");
  const labelEl = document.getElementById("frame-label");
  const ratioBar = document.getElementById("ratios");
  if (!stage || !video || !frameEl || !ratioBar) return;

  // x, y, w, h are fractions of the preview box, so the frame survives a rotation.
  let state = { mode: "full", x: 0, y: 0, w: 1, h: 1 };

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!saved || MODES.indexOf(saved.mode) < 0) return;
      const ok = [saved.x, saved.y, saved.w, saved.h].every((n) => typeof n === "number" && isFinite(n));
      if (ok && saved.w > 0 && saved.h > 0) state = { mode: saved.mode, x: saved.x, y: saved.y, w: saved.w, h: saved.h };
    } catch (err) {
      /* ignore a corrupt saved value */
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      /* storage can be full or blocked */
    }
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const box = () => ({ W: stage.clientWidth, H: stage.clientHeight });
  const ratioOf = () => (RATIOS[state.mode] ? RATIOS[state.mode] : null);

  // Pixel rectangle of the frame inside the preview box.
  function pxRect() {
    const b = box();
    return { x: state.x * b.W, y: state.y * b.H, w: state.w * b.W, h: state.h * b.H };
  }
  function setFromPx(r) {
    const b = box();
    if (!b.W || !b.H) return;
    state.x = r.x / b.W;
    state.y = r.y / b.H;
    state.w = r.w / b.W;
    state.h = r.h / b.H;
  }

  // Largest rectangle of a given ratio, centred on (cx, cy), at most `share` of the box.
  function fitRatio(ratio, cx, cy, share) {
    const b = box();
    let w = b.W * share;
    let h = w / ratio;
    if (h > b.H * share) {
      h = b.H * share;
      w = h * ratio;
    }
    return { x: clamp(cx - w / 2, 0, b.W - w), y: clamp(cy - h / 2, 0, b.H - h), w, h };
  }

  // A rectangle of a given ratio and (about) a given width, kept inside the box.
  function fitWidth(ratio, cx, cy, wantW) {
    const b = box();
    let w = Math.min(wantW, b.W);
    let h = w / ratio;
    if (h > b.H) {
      h = b.H;
      w = h * ratio;
    }
    return { x: clamp(cx - w / 2, 0, b.W - w), y: clamp(cy - h / 2, 0, b.H - h), w, h };
  }

  function setMode(mode) {
    const b = box();
    const old = pxRect();
    const cx = state.mode === "full" ? b.W / 2 : old.x + old.w / 2;
    const cy = state.mode === "full" ? b.H / 2 : old.y + old.h / 2;
    const wasFull = state.mode === "full";
    state.mode = mode;
    if (mode === "full") {
      state.x = 0;
      state.y = 0;
      state.w = 1;
      state.h = 1;
    } else if (mode === "free") {
      if (wasFull) setFromPx({ x: b.W * 0.15, y: b.H * 0.15, w: b.W * 0.7, h: b.H * 0.7 });
    } else {
      setFromPx(fitRatio(RATIOS[mode], cx, cy, 0.78));
    }
    save();
    render();
  }

  function render() {
    const b = box();
    // The frame is stored as fractions, so after the preview box changes shape (rotation)
    // a ratio frame has to be re-fitted. Only when the ratio has really drifted, so that
    // moving or resizing never rescales it.
    const ratio = ratioOf();
    if (state.mode !== "full" && ratio && b.W && b.H) {
      const r = pxRect();
      if (Math.abs(r.w / r.h - ratio) > ratio * 0.01) setFromPx(fitWidth(ratio, r.x + r.w / 2, r.y + r.h / 2, r.w));
    }
    const r = pxRect();
    frameEl.hidden = state.mode === "full";
    frameEl.style.left = r.x + "px";
    frameEl.style.top = r.y + "px";
    frameEl.style.width = r.w + "px";
    frameEl.style.height = r.h + "px";
    labelEl.textContent = state.mode === "free" ? "Free" : state.mode;
    const buttons = ratioBar.getElementsByTagName("button");
    for (let i = 0; i < buttons.length; i++) {
      const on = buttons[i].getAttribute("data-r") === state.mode;
      buttons[i].className = on ? "rbtn on" : "rbtn";
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  // ---- dragging (touch and mouse) ----
  let drag = null;

  function pointOf(e) {
    const t = e.touches && e.touches.length ? e.touches[0] : e;
    const r = stage.getBoundingClientRect();
    return { x: t.clientX - r.left - stage.clientLeft, y: t.clientY - r.top - stage.clientTop };
  }

  function begin(e) {
    if (state.mode === "full") return;
    const corner = e.target && e.target.getAttribute ? e.target.getAttribute("data-c") : null;
    drag = { corner, p0: pointOf(e), r0: pxRect() };
    if (e.cancelable) e.preventDefault(); // no page scroll or emulated mouse event while dragging
  }

  function move(e) {
    if (!drag) return;
    if (e.cancelable) e.preventDefault();
    const b = box();
    const p = pointOf(e);
    const r0 = drag.r0;
    if (!drag.corner) {
      const x = clamp(r0.x + (p.x - drag.p0.x), 0, b.W - r0.w);
      const y = clamp(r0.y + (p.y - drag.p0.y), 0, b.H - r0.h);
      setFromPx({ x, y, w: r0.w, h: r0.h });
      render();
      return;
    }
    // The opposite corner stays put; the dragged corner follows the finger.
    const west = drag.corner.indexOf("w") >= 0;
    const north = drag.corner.indexOf("n") >= 0;
    const ax = west ? r0.x + r0.w : r0.x;
    const ay = north ? r0.y + r0.h : r0.y;
    const px = clamp(p.x, 0, b.W);
    const py = clamp(p.y, 0, b.H);
    const ratio = ratioOf();
    let r;
    if (!ratio) {
      const x1 = Math.min(ax, px);
      const y1 = Math.min(ay, py);
      r = { x: x1, y: y1, w: Math.max(MIN_PX, Math.abs(px - ax)), h: Math.max(MIN_PX, Math.abs(py - ay)) };
      if (r.x + r.w > b.W) r.x = b.W - r.w;
      if (r.y + r.h > b.H) r.y = b.H - r.h;
      r.x = Math.max(0, r.x);
      r.y = Math.max(0, r.y);
    } else {
      const sx = px >= ax ? 1 : -1;
      const sy = py >= ay ? 1 : -1;
      let w = Math.max(Math.abs(px - ax), Math.abs(py - ay) * ratio);
      const roomW = sx > 0 ? b.W - ax : ax;
      const roomH = sy > 0 ? b.H - ay : ay;
      w = Math.min(w, roomW, roomH * ratio);
      w = Math.max(w, MIN_PX, MIN_PX * ratio);
      let h = w / ratio;
      // Very small boxes: never grow past the room that is left.
      if (w > roomW) { w = roomW; h = w / ratio; }
      if (h > roomH) { h = roomH; w = h * ratio; }
      r = { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h };
    }
    setFromPx(r);
    render();
  }

  function end() {
    if (!drag) return;
    drag = null;
    save();
  }

  const passiveOff = { passive: false };
  frameEl.addEventListener("touchstart", begin, passiveOff);
  document.addEventListener("touchmove", move, passiveOff);
  document.addEventListener("touchend", end);
  document.addEventListener("touchcancel", end);
  frameEl.addEventListener("mousedown", begin);
  document.addEventListener("mousemove", move);
  document.addEventListener("mouseup", end);

  ratioBar.addEventListener("click", (e) => {
    const mode = e.target && e.target.getAttribute ? e.target.getAttribute("data-r") : null;
    if (mode && MODES.indexOf(mode) >= 0) setMode(mode);
  });

  window.addEventListener("resize", render);
  window.addEventListener("orientationchange", () => setTimeout(render, 250));
  video.addEventListener("loadedmetadata", render);

  load();
  render();

  /**
   * The frame as a rectangle of the real video picture (in video pixels), taking into
   * account that the preview shows the picture cropped to fill its box (object-fit: cover).
   * { full: true } means "use the whole picture".
   */
  function getSourceRect(vw, vh) {
    const b = box();
    if (state.mode === "full" || !b.W || !b.H || !vw || !vh) return { full: true, mode: "full", sx: 0, sy: 0, sw: vw, sh: vh };
    const scale = Math.max(b.W / vw, b.H / vh);
    const ox = (b.W - vw * scale) / 2;
    const oy = (b.H - vh * scale) / 2;
    const r = pxRect();
    let sx = (r.x - ox) / scale;
    let sy = (r.y - oy) / scale;
    let sw = r.w / scale;
    let sh = r.h / scale;
    sx = clamp(sx, 0, vw - 1);
    sy = clamp(sy, 0, vh - 1);
    sw = clamp(sw, 8, vw - sx);
    sh = clamp(sh, 8, vh - sy);
    return { full: false, mode: state.mode, sx, sy, sw, sh };
  }

  window.plantFrame = { getSourceRect, refresh: render, getMode: () => state.mode };
})();
