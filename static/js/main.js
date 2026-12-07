/* KRA project page: charts, video playlists, real-robot viewer, lightbox. No dependencies. */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ data
     All numbers are copied from the paper's tables. */
  const DOM_CONDS = [
    { code: "CR", name: "Closed-loop reactivity", group: "Interaction" },
    { code: "DA", name: "Dynamic adaptation", group: "Interaction" },
    { code: "LS", name: "Long-horizon sequencing", group: "Interaction" },
    { code: "VU", name: "Visual understanding", group: "Perception" },
    { code: "SR", name: "Spatial reasoning", group: "Perception" },
    { code: "MP", name: "Motion perception", group: "Perception" },
    { code: "VG", name: "Visual changes", group: "Generalization" },
    { code: "MG", name: "Motion changes", group: "Generalization" },
    { code: "DR", name: "Disturbance robustness", group: "Generalization" },
  ];
  const DOM = [
    { id: "dynamicvla", name: "DynamicVLA",
      base: [35, 6, 13, 26, 28, 12, 32, 54, 27], kra: [41, 15, 19, 29, 28, 14, 41, 62, 28], avg: [25.89, 30.78] },
    { id: "pi05", name: "π0.5",
      base: [11, 9.5, 3, 9.5, 7.5, 12.5, 7, 22, 2.5], kra: [15, 30, 21.5, 24, 15, 19, 8.5, 28, 10.5], avg: [9.39, 19.06] },
    { id: "vlash", name: "VLASH",
      base: [7, 5, 1, 7, 4, 7, 3, 9, 1], kra: [9, 12, 1, 9, 8, 7, 7, 10, 1], avg: [4.89, 7.11] },
    { id: "smolvla", name: "SmolVLA",
      base: [2.5, 1.5, 0, 1.5, 1.5, 3.5, 0, 4.5, 1], kra: [3, 8.5, 0, 4.5, 1.5, 3.5, 3.5, 6, 1.5], avg: [1.78, 3.56] },
  ];
  const SPEED = {
    x: ["1×", "1.5×", "2×"],
    xNote: ["training speed", "held-out", "held-out"],
    base: [25.45, 21.43, 7.02],
    kra: [56.46, 29.03, 10.89],
  };
  const ABLATION = [
    { label: "Raw actions", sub: "velocity-conditioned DynamicVLA", v: 25.89, kind: "base" },
    { label: "+ Residual training", sub: "constant-velocity profile", v: 30.17, kind: "kra" },
    { label: "+ VPD", sub: "constant-acceleration forecast", v: 30.56, kind: "kra" },
    { label: "+ VI", sub: "full KRA", v: 30.78, kind: "kra" },
  ];

  const SVGNS = "http://www.w3.org/2000/svg";
  const fmt = (v, d = 2) => Number(v).toFixed(d);
  const fmtPP = (d) => (d >= 0 ? "+" : "−") + Math.abs(d).toFixed(2) + " pp";

  function el(tag, attrs, parent, text) {
    const n = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }

  /* Horizontal bar, square at the baseline, 4px rounded data-end. */
  function barPath(x0, x1, y, h, r = 4) {
    const w = x1 - x0;
    if (w <= 0.5) return "";
    r = Math.min(r, w, h / 2);
    return `M${x0},${y}H${x1 - r}A${r},${r} 0 0 1 ${x1},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x1 - r},${y + h}H${x0}Z`;
  }

  /* ------------------------------------------------------------------ tooltip */
  const tip = document.getElementById("tooltip");
  function showTip(html, evt) {
    tip.innerHTML = html;
    tip.hidden = false;
    moveTip(evt);
  }
  function moveTip(evt) {
    if (tip.hidden) return;
    const pad = 14, r = tip.getBoundingClientRect();
    let x = evt.clientX + pad, y = evt.clientY + pad;
    if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - pad;
    if (y + r.height > window.innerHeight - 8) y = evt.clientY - r.height - pad;
    tip.style.left = Math.max(8, x) + "px";
    tip.style.top = Math.max(8, y) + "px";
  }
  function hideTip() { tip.hidden = true; }
  const sw = (cls) => `<i style="background:var(${cls === "kra" ? "--accent" : "--base"})"></i>`;
  function pairTip(title, base, kra, baseName = "Baseline", kraName = "+ KRA", unit = "%") {
    return `<div class="tt-title">${title}</div>
      <div class="tt-row"><span>${sw("base")}${baseName}</span><b>${fmt(base)}${unit}</b></div>
      <div class="tt-row"><span>${sw("kra")}${kraName}</span><b>${fmt(kra)}${unit}</b></div>
      <div class="tt-delta">${fmtPP(kra - base)}</div>`;
  }
  function bindTip(node, htmlFn) {
    node.addEventListener("pointerenter", (e) => showTip(htmlFn(), e));
    node.addEventListener("pointermove", moveTip);
    node.addEventListener("pointerleave", hideTip);
  }

  /* ------------------------------------------------------------------ paired horizontal bars
     rows: [{label, sub, group?, base, kra, title}] */
  function pairedBars(container, rows, opts) {
    const W = Math.max(280, container.clientWidth);
    const narrow = W < 460;
    const labelW = opts.labelW ? opts.labelW(narrow) : (narrow ? 92 : 150);
    const valueRoom = narrow ? 82 : 96;
    const barH = opts.barH || (narrow ? 11 : 13), gap = 2, rowPad = opts.rowPad || (narrow ? 12 : 14);
    const groupH = 22;
    const max = opts.max, ticks = opts.ticks;
    const x0 = labelW, x1 = W - valueRoom;
    const sx = (v) => x0 + (v / max) * (x1 - x0);

    let y = 4, layout = [], lastGroup = null;
    rows.forEach((r) => {
      if (r.group && r.group !== lastGroup) { layout.push({ group: r.group, y: y + 14 }); y += groupH; lastGroup = r.group; }
      layout.push({ row: r, y });
      y += barH * 2 + gap + rowPad;
    });
    const plotBottom = y - rowPad + 8;
    const H = plotBottom + 22;

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H });
    // grid + ticks
    ticks.forEach((t) => {
      const x = sx(t);
      el("line", { x1: x, x2: x, y1: 0, y2: plotBottom, class: t === 0 ? "axis" : "grid" }, svg);
      el("text", { x, y: plotBottom + 16, "text-anchor": "middle", class: "tick" }, svg, t);
    });

    layout.forEach((item) => {
      if (item.group) {
        el("text", { x: 0, y: item.y, class: "grp" }, svg, item.group);
        return;
      }
      const r = item.row, yy = item.y;
      const g = el("g", { class: "row" }, svg);
      el("rect", { x: 0, y: yy - rowPad / 2, width: W, height: barH * 2 + gap + rowPad, rx: 6, class: "row-hl" }, g);
      const midY = yy + barH + gap / 2;
      const twoLine = r.sub && !narrow && !opts.inlineSub;
      el("text", { x: 0, y: twoLine ? midY - 2 : midY + 4.5, class: "lab" }, g, r.label);
      if (twoLine) el("text", { x: 0, y: midY + 13, class: "lab-sub" }, g, r.sub);
      else if (r.sub && !narrow && opts.inlineSub) el("text", { x: 28, y: midY + 4, class: "lab-sub" }, g, r.sub);
      const pb = barPath(x0, sx(r.base), yy, barH);
      const pk = barPath(x0, sx(r.kra), yy + barH + gap, barH);
      if (pb) el("path", { d: pb, class: "m-base" }, g);
      if (pk) el("path", { d: pk, class: "m-kra" }, g);
      el("text", { x: sx(r.base) + 6, y: yy + barH - 2, class: "val" }, g, fmt(r.base, opts.dec ?? 2));
      const tk = el("text", { x: sx(r.kra) + 6, y: yy + 2 * barH + gap - 2, class: "val strong" }, g, fmt(r.kra, opts.dec ?? 2));
      if (opts.showDelta && !narrow) {
        // place the delta after the KRA value label
        const d = r.kra - r.base;
        const dx = sx(r.kra) + 6 + (fmt(r.kra, opts.dec ?? 2).length * 7.2) + 8;
        if (d !== 0 && dx + 60 < W + 40) el("text", { x: dx, y: yy + 2 * barH + gap - 2, class: "delta" }, g, (d > 0 ? "+" : "−") + Math.abs(d).toFixed(opts.dec ?? 2));
        void tk;
      }
      const hit = el("rect", { x: 0, y: yy - rowPad / 2, width: W, height: barH * 2 + gap + rowPad, class: "hit" }, g);
      bindTip(hit, () => pairTip(r.title || r.label, r.base, r.kra, opts.baseName, opts.kraName));
    });

    container.replaceChildren(svg);
  }

  /* ------------------------------------------------------------------ single-series horizontal bars (ablation) */
  function stepBars(container, rows, opts) {
    const W = Math.max(280, container.clientWidth);
    const narrow = W < 460;
    const labelW = narrow ? 134 : 190;
    const valueRoom = narrow ? 92 : 110;
    const barH = 18, rowPad = narrow ? 18 : 16;
    const x0 = labelW, x1 = W - valueRoom;
    const sx = (v) => x0 + (v / opts.max) * (x1 - x0);
    let y = 6;
    const layout = rows.map((r) => { const o = { r, y }; y += barH + rowPad; return o; });
    const plotBottom = y - rowPad + 8, H = plotBottom + 22;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H });
    opts.ticks.forEach((t) => {
      const x = sx(t);
      el("line", { x1: x, x2: x, y1: 0, y2: plotBottom, class: t === 0 ? "axis" : "grid" }, svg);
      el("text", { x, y: plotBottom + 16, "text-anchor": "middle", class: "tick" }, svg, t);
    });
    layout.forEach(({ r, y: yy }, i) => {
      const g = el("g", { class: "row" }, svg);
      el("rect", { x: 0, y: yy - rowPad / 2, width: W, height: barH + rowPad, rx: 6, class: "row-hl" }, g);
      el("text", { x: 0, y: yy + (narrow ? 13 : 8), class: "lab" }, g, r.label);
      if (!narrow) el("text", { x: 0, y: yy + 23, class: "lab-sub" }, g, r.sub);
      el("path", { d: barPath(x0, sx(r.v), yy, barH), class: r.kind === "kra" ? "m-kra" : "m-base" }, g);
      el("text", { x: sx(r.v) + 6, y: yy + 13.5, class: "val strong" }, g, fmt(r.v));
      if (i > 0) {
        const d = r.v - rows[i - 1].v;
        el("text", { x: sx(r.v) + 6 + 40, y: yy + 13.5, class: "delta" }, g, (d >= 0 ? "+" : "−") + Math.abs(d).toFixed(2));
      }
      const hit = el("rect", { x: 0, y: yy - rowPad / 2, width: W, height: barH + rowPad, class: "hit" }, g);
      bindTip(hit, () => {
        const prev = i > 0 ? `<div class="tt-delta">${fmtPP(r.v - rows[i - 1].v)} vs. previous row</div>` : "";
        return `<div class="tt-title">${r.label}</div><div class="tt-row"><span>${sw(r.kind)}${r.sub}</span><b>${fmt(r.v)}%</b></div>${prev}`;
      });
    });
    container.replaceChildren(svg);
  }

  /* ------------------------------------------------------------------ line chart (speed sweep) */
  function lineChart(container, data) {
    const W = Math.max(280, container.clientWidth);
    const narrow = W < 460;
    const H = narrow ? 250 : 270;
    const m = { l: 34, r: narrow ? 70 : 118, t: 14, b: 42 };
    const max = 70, ticks = [0, 20, 40, 60];
    const n = data.x.length;
    const sx = (i) => m.l + 18 + (i / (n - 1)) * (W - m.l - m.r - 36);
    const sy = (v) => H - m.b - (v / max) * (H - m.t - m.b);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H });
    ticks.forEach((t) => {
      el("line", { x1: m.l, x2: W - m.r + 10, y1: sy(t), y2: sy(t), class: t === 0 ? "axis" : "grid" }, svg);
      el("text", { x: m.l - 8, y: sy(t) + 4, "text-anchor": "end", class: "tick" }, svg, t);
    });
    data.x.forEach((lab, i) => {
      el("text", { x: sx(i), y: H - m.b + 18, "text-anchor": "middle", class: "lab" }, svg, lab);
      el("text", { x: sx(i), y: H - m.b + 33, "text-anchor": "middle", class: "lab-sub" }, svg, data.xNote[i]);
    });
    const xh = el("line", { x1: 0, x2: 0, y1: m.t, y2: H - m.b, class: "xhair", visibility: "hidden" }, svg);
    const series = [
      { key: "base", cls: "base", name: "DynamicVLA" },
      { key: "kra", cls: "kra", name: "KRA + DynamicVLA" },
    ];
    series.forEach((s) => {
      const pts = data[s.key].map((v, i) => `${sx(i)},${sy(v)}`).join(" ");
      el("polyline", { points: pts, fill: "none", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round", class: "l-" + s.cls }, svg);
    });
    series.forEach((s) => {
      data[s.key].forEach((v, i) => el("circle", { cx: sx(i), cy: sy(v), r: 4.5, class: "m-" + s.cls + " dot-ring" }, svg));
    });
    // direct end labels (series separate at the right edge)
    const lastI = n - 1;
    const yb = sy(data.base[lastI]), yk = sy(data.kra[lastI]);
    const sep = Math.max(16, Math.abs(yb - yk));
    const yK = Math.min(yk, yb) === yk ? yk - (sep - Math.abs(yb - yk)) / 2 : yk;
    const yB = yK + sep;
    el("text", { x: sx(lastI) + 12, y: yK + 4, class: "val strong" }, svg, narrow ? "KRA" : "KRA + DynamicVLA");
    el("text", { x: sx(lastI) + 12, y: yB + 6, class: "val" }, svg, "DynamicVLA");
    // first-point value labels
    el("text", { x: sx(0) + 10, y: sy(data.kra[0]) - 8, class: "val strong" }, svg, fmt(data.kra[0]));
    el("text", { x: sx(0) + 10, y: sy(data.base[0]) + 18, class: "val" }, svg, fmt(data.base[0]));

    // hover: snap to nearest x
    const hit = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r + 10, height: H - m.t - m.b, class: "hit" }, svg);
    const onMove = (e) => {
      const pt = svg.getBoundingClientRect();
      const px = ((e.clientX - pt.left) / pt.width) * W;
      let best = 0, bd = Infinity;
      for (let i = 0; i < n; i++) { const d = Math.abs(sx(i) - px); if (d < bd) { bd = d; best = i; } }
      xh.setAttribute("x1", sx(best)); xh.setAttribute("x2", sx(best)); xh.setAttribute("visibility", "visible");
      const b = data.base[best], k = data.kra[best];
      showTip(pairTip(`${data.x[best]} speed · ${data.xNote[best]}`, b, k, "DynamicVLA", "KRA + DynamicVLA") +
        `<div class="tt-row" style="margin-top:2px"><span>Ratio</span><b>${(k / b).toFixed(2)}×</b></div>`, e);
    };
    hit.addEventListener("pointermove", onMove);
    hit.addEventListener("pointerenter", onMove);
    hit.addEventListener("pointerleave", () => { hideTip(); xh.setAttribute("visibility", "hidden"); });
    container.replaceChildren(svg);
  }

  /* ------------------------------------------------------------------ chart wiring */
  const REAL = [
    { obj: "Orange", rows: [["0.3 m/s", 50, 65], ["0.5 m/s", 40, 50]] },
    { obj: "Striped ball", rows: [["0.3 m/s", 35, 40], ["0.5 m/s", 25, 35]] },
    { obj: "Marker", rows: [["0.3 m/s", 25, 35], ["0.5 m/s", 20, 25]] },
  ];
  const avgEl = document.getElementById("chart-dom-avg");
  const condEl = document.getElementById("chart-dom-cond");
  const speedEl = document.getElementById("chart-speed");
  const ablEl = document.getElementById("chart-ablation");
  const realEl = document.getElementById("chart-real");
  const segBackbone = document.getElementById("seg-backbone");
  let current = DOM[0];

  DOM.forEach((b, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", i === 0 ? "true" : "false");
    btn.textContent = b.name;
    btn.addEventListener("click", () => {
      current = b;
      segBackbone.querySelectorAll("button").forEach((x) => x.setAttribute("aria-selected", x === btn ? "true" : "false"));
      drawCond();
    });
    segBackbone.appendChild(btn);
  });

  function drawAvg() {
    pairedBars(avgEl, DOM.map((b) => ({ label: b.name, base: b.avg[0], kra: b.avg[1], title: b.name + " · mean of 9 conditions" })),
      { max: 35, ticks: [0, 10, 20, 30], showDelta: true, labelW: (n) => (n ? 90 : 108), barH: 20, rowPad: 30,
        baseName: "Velocity-conditioned", kraName: "+ KRA" });
  }
  function drawCond() {
    const b = current;
    pairedBars(condEl, DOM_CONDS.map((c, i) => ({
      label: c.code, sub: c.name, group: c.group, base: b.base[i], kra: b.kra[i], title: `${b.name} · ${c.name} (${c.code})`,
    })), { max: 70, ticks: [0, 20, 40, 60], dec: 1, labelW: (n) => (n ? 40 : 172), barH: 9, rowPad: 9, inlineSub: true,
      baseName: b.name, kraName: "KRA + " + b.name });
    condEl.setAttribute("aria-label", `Per-condition success for ${b.name}, baseline versus KRA.`);
  }
  function drawReal() {
    const rows = [];
    REAL.forEach((o) => o.rows.forEach(([sp, b, k]) => rows.push({ label: sp, group: o.obj, base: b, kra: k, title: `${o.obj} · ${sp} · 20 trials each` })));
    pairedBars(realEl, rows, { max: 70, ticks: [0, 20, 40, 60], dec: 0, labelW: (n) => (n ? 64 : 76), barH: 10, rowPad: 10,
      baseName: "DynamicVLA", kraName: "KRA + DynamicVLA" });
  }
  function drawSpeed() { lineChart(speedEl, SPEED); }
  function drawAbl() { stepBars(ablEl, ABLATION, { max: 35, ticks: [0, 10, 20, 30] }); }
  function drawAll() { drawAvg(); drawCond(); drawReal(); drawSpeed(); drawAbl(); }

  drawAll();
  let rT;
  let lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rT); rT = setTimeout(drawAll, 120);
  });
  window.addEventListener("scroll", hideTip, { passive: true });

  /* ------------------------------------------------------------------ video helpers */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const vid = (name) => `static/videos/${name}.mp4`;
  const poster = (name) => `static/images/${name}_poster.jpg`;
  const tryPlay = (v) => {
    if (!v.currentSrc && !v.getAttribute("src")) return;
    const p = v.play();
    if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") v.setAttribute("controls", ""); });
  };

  /* Run cb(true/false) as the element enters / leaves the viewport. */
  function onVisible(node, cb, threshold = 0.3) {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { threshold }).observe(node);
  }

  /* Drive a CSS --p progress variable from a video while it plays. */
  function trackProgress(getVideo, getTarget) {
    let raf = 0;
    const tick = () => {
      const v = getVideo(), t = getTarget();
      if (v && t && v.duration) t.style.setProperty("--p", Math.min(1, v.currentTime / v.duration).toFixed(4));
      raf = requestAnimationFrame(tick);
    };
    return { start() { if (!raf) raf = requestAnimationFrame(tick); }, stop() { cancelAnimationFrame(raf); raf = 0; } };
  }

  /* ------------------------------------------------------------------ playlists (hero reel, method stepper)
     One <video>, a set of [data-src] buttons; plays them in order and loops the list. */
  document.querySelectorAll("[data-playlist]").forEach((root) => {
    const video = root.querySelector("video");
    const btns = Array.from(root.querySelectorAll("[data-src]"));
    const cap = root.querySelector(".stepper-cap");
    let idx = 0, visible = false;
    const prog = trackProgress(() => video, () => btns[idx]);

    function select(k) {
      idx = k;
      btns.forEach((b, j) => {
        b.setAttribute("aria-selected", j === k ? "true" : "false");
        b.style.setProperty("--p", 0);
      });
      if (cap) { const c = btns[k].querySelector(".c"); cap.textContent = c ? c.textContent : ""; }
      root.classList.add("is-switching");
      setTimeout(() => {
        video.poster = poster(btns[k].dataset.src);
        video.src = vid(btns[k].dataset.src);
        video.load();
        root.classList.remove("is-switching");
        if (visible && !reduceMotion) tryPlay(video);
      }, 180);
    }
    btns.forEach((b, j) => { b.type = "button"; b.addEventListener("click", () => select(j)); });
    video.addEventListener("ended", () => select((idx + 1) % btns.length));
    video.addEventListener("play", () => prog.start());
    video.addEventListener("pause", () => prog.stop());
    if (reduceMotion) video.setAttribute("controls", "");
    select(0);
    onVisible(root, (v) => {
      visible = v;
      if (v && !reduceMotion) tryPlay(video); else video.pause();
    });
  });

  /* ------------------------------------------------------------------ real-robot pair viewer
     Two synchronized videos per object; outcome badges appear when each clip ends. */
  document.querySelectorAll("[data-pairview]").forEach((root) => {
    const tabs = Array.from(root.querySelectorAll("[data-obj]"));
    const vids = { base: root.querySelector('video[data-side="base"]'), kra: root.querySelector('video[data-side="kra"]') };
    const badges = { base: vids.base.parentElement.querySelector(".badge"), kra: vids.kra.parentElement.querySelector(".badge") };
    const cap = root.querySelector(".pair-cap");
    let idx = 0, visible = false, timer = 0, done = { base: false, kra: false };
    const longer = () => (vids.base.duration || 0) > (vids.kra.duration || 0) ? vids.base : vids.kra;
    const prog = trackProgress(longer, () => tabs[idx]);
    const file = (obj, side) => `real_${obj}_${side === "base" ? "dynamicvla" : "kra"}`;

    function showBadge(side) {
      const outcome = tabs[idx].dataset[side];
      badges[side].className = "badge " + outcome;
      badges[side].textContent = outcome === "success" ? "✓ Success" : "✗ Miss";
      badges[side].hidden = false;
    }
    function playBoth() {
      if (!visible || reduceMotion) return;
      ["base", "kra"].forEach((s) => { if (!done[s]) tryPlay(vids[s]); });
    }
    function select(k, autoplay) {
      clearTimeout(timer);
      idx = k; done = { base: false, kra: false };
      tabs.forEach((b, j) => { b.setAttribute("aria-selected", j === k ? "true" : "false"); b.style.setProperty("--p", 0); });
      cap.textContent = tabs[k].dataset.cap;
      ["base", "kra"].forEach((s) => {
        badges[s].hidden = true;
        const name = file(tabs[k].dataset.obj, s);
        vids[s].poster = poster(name);
        vids[s].src = vid(name);
        vids[s].load();
      });
      if (autoplay) playBoth();
    }
    ["base", "kra"].forEach((s) => {
      vids[s].addEventListener("ended", () => {
        done[s] = true; showBadge(s);
        if (done.base && done.kra) {
          prog.stop(); tabs[idx].style.setProperty("--p", 1);
          timer = setTimeout(() => select((idx + 1) % tabs.length, true), 2200);
        }
      });
      vids[s].addEventListener("play", () => prog.start());
      if (reduceMotion) vids[s].setAttribute("controls", "");
    });
    tabs.forEach((b, j) => { b.type = "button"; b.addEventListener("click", () => select(j, true)); });
    select(0, false);
    onVisible(root, (v) => {
      visible = v;
      if (v) playBoth(); else { vids.base.pause(); vids.kra.pause(); prog.stop(); }
    });
  });

  /* ------------------------------------------------------------------ single looping clips: play only while visible */
  document.querySelectorAll("video.loop").forEach((v) => {
    if (reduceMotion) { v.setAttribute("controls", ""); return; }
    onVisible(v, (vis) => (vis ? tryPlay(v) : v.pause()), 0.25);
  });

  /* ------------------------------------------------------------------ main video chapters */
  const mainVid = document.getElementById("main-video");
  const chapterBtns = Array.from(document.querySelectorAll(".chapters button"));
  chapterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      mainVid.currentTime = parseFloat(btn.dataset.t);
      mainVid.play().catch(() => {});
    });
  });
  mainVid.addEventListener("timeupdate", () => {
    const t = mainVid.currentTime;
    let active = null;
    chapterBtns.forEach((b) => { if (parseFloat(b.dataset.t) <= t + 0.25) active = b; });
    chapterBtns.forEach((b) => b.classList.toggle("active", b === active && t > 0));
  });

  /* ------------------------------------------------------------------ lightbox */
  const lb = document.getElementById("lightbox");
  const lbImg = lb.querySelector("img");
  document.querySelectorAll(".zoomable img").forEach((img) => {
    img.addEventListener("click", () => {
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt;
      if (typeof lb.showModal === "function") lb.showModal(); else window.open(img.src, "_blank");
    });
  });
  lb.querySelector(".lb-close").addEventListener("click", () => lb.close());
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });

  /* ------------------------------------------------------------------ copy BibTeX */
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = document.querySelector(btn.dataset.copy).textContent;
      try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; }
      catch (e) {
        const r = document.createRange(); r.selectNodeContents(document.querySelector(btn.dataset.copy));
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); btn.textContent = "Selected";
      }
      setTimeout(() => (btn.textContent = "Copy"), 1600);
    });
  });

  /* ------------------------------------------------------------------ nav border on scroll */
  const nav = document.querySelector(".nav");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
