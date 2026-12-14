/* Minimal SVG chart helpers: line/scatter charts with crosshair tooltips,
   and horizontal bar charts. Colours come from CSS custom properties so the
   charts follow the page's light/dark theme. */
(function (global) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  function css(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function fmt(v, digits) {
    if (v === null || v === undefined || !isFinite(v)) return "–";
    const a = Math.abs(v);
    if (a !== 0 && (a >= 1e5 || a < 1e-3)) return v.toExponential(2).replace("e+", "e");
    return Number(v.toPrecision(digits || 4)).toString();
  }

  function scale(d0, d1, r0, r1, log) {
    if (log) {
      const l0 = Math.log10(d0), l1 = Math.log10(d1);
      const f = (v) => r0 + ((Math.log10(v) - l0) / (l1 - l0)) * (r1 - r0);
      f.inv = (p) => Math.pow(10, l0 + ((p - r0) / (r1 - r0)) * (l1 - l0));
      return f;
    }
    const f = (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
    f.inv = (p) => d0 + ((p - r0) / (r1 - r0)) * (d1 - d0);
    return f;
  }

  function niceTicks(lo, hi, count) {
    const span = hi - lo;
    if (span <= 0) return [lo];
    const step0 = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const err = step0 / mag;
    const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
    const out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toPrecision(12));
    return out;
  }
  function logTicks(lo, hi) {
    const out = [];
    const e0 = Math.floor(Math.log10(lo)), e1 = Math.ceil(Math.log10(hi));
    const stride = Math.max(1, Math.ceil((e1 - e0) / 6));
    for (let e = e0; e <= e1; e += stride) {
      const v = Math.pow(10, e);
      if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v);
    }
    return out;
  }
  function logLabel(v) {
    const e = Math.round(Math.log10(v));
    if (e >= -2 && e <= 4) return String(+v.toPrecision(3));
    const sup = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
    return "10" + String(e).split("").map((c) => sup[c]).join("");
  }

  // Shared tooltip element
  let tip;
  function tooltip() {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "chart-tip";
      tip.setAttribute("role", "status");
      document.body.appendChild(tip);
    }
    return tip;
  }
  function showTip(html, clientX, clientY) {
    const t = tooltip();
    t.innerHTML = html;
    t.style.display = "block";
    const w = t.offsetWidth, h = t.offsetHeight;
    let x = clientX + 14, y = clientY - h - 10;
    if (x + w > window.innerWidth - 8) x = clientX - w - 14;
    if (y < 8) y = clientY + 16;
    t.style.left = x + window.scrollX + "px";
    t.style.top = y + window.scrollY + "px";
  }
  function hideTip() { if (tip) tip.style.display = "none"; }

  /**
   * lineChart(container, opts)
   * opts: {
   *   series: [{name, color (css var name), dash, points:[{x,y,meta}], kind:'line'|'points', label:bool}],
   *   xLog, yLog, xLabel, yLabel, title, xDomain, yDomain, height,
   *   xTicks (array), xTickFormat, yTickFormat, bands:[{x0,x1,label,color}], hlines:[{y,label}],
   *   tipX (fn x->string), tipY (fn (y, point, series)->string), snap:'x'|'nearest'
   * }
   */
  function lineChart(container, opts) {
    container.innerHTML = "";
    const width = Math.max(260, container.clientWidth || 600);
    const height = opts.height || Math.round(Math.min(360, Math.max(200, width * 0.62)));
    const m = { t: opts.title ? 28 : 12, r: opts.rightPad || 16, b: opts.xLabel ? 44 : 28, l: opts.yLabel ? 58 : 44 };
    const svg = el("svg", { width: width, height: height, viewBox: `0 0 ${width} ${height}`, class: "chart", role: "img",
      "aria-label": opts.aria || opts.title || "chart" }, container);

    const all = [];
    opts.series.forEach((s) => s.points.forEach((p) => { if (p.y !== null && isFinite(p.y)) all.push(p); }));
    let [x0, x1] = opts.xDomain || [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))];
    let [y0, y1] = opts.yDomain || [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))];
    if (!opts.yDomain) {
      if (opts.yLog) { y0 = y0 / 1.4; y1 = y1 * 1.4; }
      else { const pad = (y1 - y0 || Math.abs(y1) || 1) * 0.08; y0 -= pad; y1 += pad; }
    }
    const X = scale(x0, x1, m.l, width - m.r, opts.xLog);
    const Y = scale(y0, y1, height - m.b, m.t, opts.yLog);

    const ink2 = css("--text-secondary"), grid = css("--grid"), axis = css("--axis");

    if (opts.title) el("text", { x: m.l, y: 16, class: "chart-title", fill: css("--text-primary") }, svg).textContent = opts.title;

    // bands
    (opts.bands || []).forEach((b) => {
      const bx0 = Math.max(m.l, X(b.x0)), bx1 = Math.min(width - m.r, X(b.x1));
      el("rect", { x: bx0, y: m.t, width: Math.max(0, bx1 - bx0), height: height - m.b - m.t, fill: css(b.color || "--band"), opacity: 0.55, rx: 3 }, svg);
      if (b.label) el("text", { x: (bx0 + bx1) / 2, y: m.t + 12, "text-anchor": "middle", class: "chart-note", fill: ink2 }, svg).textContent = b.label;
    });

    // grid + y ticks
    const yt = opts.yTicks || (opts.yLog ? logTicks(y0, y1) : niceTicks(y0, y1, 5));
    yt.forEach((v) => {
      const py = Y(v);
      el("line", { x1: m.l, x2: width - m.r, y1: py, y2: py, stroke: grid, "stroke-width": 1 }, svg);
      el("text", { x: m.l - 6, y: py + 4, "text-anchor": "end", class: "tick", fill: ink2 }, svg).textContent =
        opts.yTickFormat ? opts.yTickFormat(v) : opts.yLog ? logLabel(v) : fmt(v, 3);
    });
    // x ticks
    const xt = opts.xTicks || (opts.xLog ? logTicks(x0, x1) : niceTicks(x0, x1, Math.max(3, Math.floor(width / 90))));
    el("line", { x1: m.l, x2: width - m.r, y1: height - m.b, y2: height - m.b, stroke: axis }, svg);
    xt.forEach((v) => {
      const px = X(v);
      el("line", { x1: px, x2: px, y1: height - m.b, y2: height - m.b + 4, stroke: axis }, svg);
      el("text", { x: px, y: height - m.b + 16, "text-anchor": "middle", class: "tick", fill: ink2 }, svg).textContent =
        opts.xTickFormat ? opts.xTickFormat(v) : fmt(v, 3);
    });
    (opts.hlines || []).forEach((h) => {
      const py = Y(h.y);
      el("line", { x1: m.l, x2: width - m.r, y1: py, y2: py, stroke: ink2, "stroke-dasharray": "2 4", "stroke-width": 1.2 }, svg);
      if (h.label) el("text", { x: width - m.r, y: py - 5, "text-anchor": "end", class: "chart-note", fill: ink2 }, svg).textContent = h.label;
    });
    if (opts.xLabel) el("text", { x: (m.l + width - m.r) / 2, y: height - 6, "text-anchor": "middle", class: "axis-label", fill: ink2 }, svg).textContent = opts.xLabel;
    if (opts.yLabel) {
      const t = el("text", { x: 0, y: 0, "text-anchor": "middle", class: "axis-label", fill: ink2,
        transform: `translate(14 ${(m.t + height - m.b) / 2}) rotate(-90)` }, svg);
      t.textContent = opts.yLabel;
    }

    const clipId = "c" + Math.random().toString(36).slice(2);
    const cp = el("clipPath", { id: clipId }, el("defs", {}, svg));
    el("rect", { x: m.l, y: m.t - 4, width: width - m.l - m.r, height: height - m.t - m.b + 8 }, cp);
    const plot = el("g", { "clip-path": `url(#${clipId})` }, svg);

    const surface = css("--surface");
    opts.series.forEach((s) => {
      const col = css(s.color);
      if (s.kind === "points") {
        s.points.forEach((p) => {
          if (p.y === null || !isFinite(p.y)) return;
          el("circle", { cx: X(p.x), cy: Y(p.y), r: s.r || 4.5, fill: col, stroke: surface, "stroke-width": 1.5, opacity: s.opacity || 1 }, plot);
        });
        return;
      }
      let d = "", pen = false;
      s.points.forEach((p) => {
        if (p.y === null || !isFinite(p.y) || p.gap) { pen = false; return; }
        d += (pen ? "L" : "M") + X(p.x).toFixed(1) + " " + Y(p.y).toFixed(1);
        pen = true;
      });
      el("path", { d: d, fill: "none", stroke: col, "stroke-width": s.width || 2, "stroke-dasharray": s.dash || null,
        "stroke-linejoin": "round", "stroke-linecap": "round" }, plot);
      if (s.markers) s.points.forEach((p) => {
        if (p.y === null || !isFinite(p.y)) return;
        el("circle", { cx: X(p.x), cy: Y(p.y), r: 3.5, fill: col, stroke: surface, "stroke-width": 1.5 }, plot);
      });
    });

    // direct labels at line ends
    const labelled = opts.series.filter((s) => s.label && s.kind !== "points");
    const placed = [];
    labelled.forEach((s) => {
      const pts = s.points.filter((p) => p.y !== null && isFinite(p.y) && !p.gap);
      if (!pts.length) return;
      const p = s.labelAt ? pts.reduce((a, b) => Math.abs(b.x - s.labelAt) < Math.abs(a.x - s.labelAt) ? b : a) : pts[pts.length - 1];
      let py = Y(p.y) + (s.labelDy || -8);
      placed.forEach((q) => { if (Math.abs(q - py) < 13) py = q + (py >= q ? 13 : -13); });
      placed.push(py);
      el("text", { x: Math.min(X(p.x), width - m.r) - 2, y: py, "text-anchor": "end", class: "direct-label", fill: css("--text-primary") }, svg).textContent = s.name;
    });

    // hover layer
    const cross = el("line", { y1: m.t, y2: height - m.b, stroke: axis, "stroke-width": 1, visibility: "hidden" }, svg);
    const dots = opts.series.map((s) => el("circle", { r: 5, fill: css(s.color), stroke: surface, "stroke-width": 2, visibility: "hidden" }, svg));
    const hit = el("rect", { x: m.l, y: m.t, width: width - m.l - m.r, height: height - m.t - m.b, fill: "transparent" }, svg);

    function move(ev) {
      const rect = svg.getBoundingClientRect();
      const px = (ev.clientX - rect.left) * (width / rect.width);
      const py = (ev.clientY - rect.top) * (height / rect.height);
      let rows = [], cx = null, title = "";
      if (opts.snap === "nearest") {
        let best = null;
        opts.series.forEach((s, i) => s.points.forEach((p) => {
          if (p.y === null || !isFinite(p.y)) return;
          const dd = Math.hypot(X(p.x) - px, Y(p.y) - py);
          if (!best || dd < best.d) best = { d: dd, s: s, p: p, i: i };
        }));
        dots.forEach((d) => d.setAttribute("visibility", "hidden"));
        cross.setAttribute("visibility", "hidden");
        if (!best || best.d > 40) { hideTip(); return; }
        dots[best.i].setAttribute("cx", X(best.p.x)); dots[best.i].setAttribute("cy", Y(best.p.y));
        dots[best.i].setAttribute("visibility", "visible");
        const html = opts.tipNearest ? opts.tipNearest(best.p, best.s) : `${best.s.name}: ${fmt(best.p.y)}`;
        showTip(html, ev.clientX, ev.clientY);
        return;
      }
      const xv = X.inv(px);
      opts.series.forEach((s, i) => {
        const pts = s.points.filter((p) => p.y !== null && isFinite(p.y) && !p.gap);
        if (!pts.length || s.noTip) { dots[i].setAttribute("visibility", "hidden"); return; }
        let best = pts[0];
        pts.forEach((p) => { if (Math.abs(X(p.x) - px) < Math.abs(X(best.x) - px)) best = p; });
        if (Math.abs(X(best.x) - px) > (opts.snapTol || 30)) { dots[i].setAttribute("visibility", "hidden"); return; }
        cx = X(best.x);
        dots[i].setAttribute("cx", cx); dots[i].setAttribute("cy", Y(best.y));
        dots[i].setAttribute("visibility", "visible");
        title = opts.tipX ? opts.tipX(best.x) : fmt(best.x);
        rows.push(`<div class="tip-row"><span class="sw" style="background:${css(s.color)}"></span>${s.name}<b>${opts.tipY ? opts.tipY(best.y, best, s) : fmt(best.y)}</b></div>`);
      });
      if (!rows.length) { hideTip(); cross.setAttribute("visibility", "hidden"); return; }
      cross.setAttribute("x1", cx); cross.setAttribute("x2", cx); cross.setAttribute("visibility", "visible");
      showTip(`<div class="tip-title">${title}</div>${rows.join("")}`, ev.clientX, ev.clientY);
    }
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerleave", () => {
      hideTip(); cross.setAttribute("visibility", "hidden");
      dots.forEach((d) => d.setAttribute("visibility", "hidden"));
    });
    return svg;
  }

  /**
   * barChart(container, opts): horizontal bars.
   * opts: { rows:[{label, value, color}], xLabel, format, refLine:{value,label} }
   */
  function barChart(container, opts) {
    container.innerHTML = "";
    const width = Math.max(260, container.clientWidth || 500);
    const rowH = 30, gap = 8;
    const m = { t: opts.title ? 26 : 6, r: 64, b: opts.xLabel ? 36 : 10, l: opts.labelWidth || 110 };
    const height = m.t + m.b + opts.rows.length * (rowH + gap) - gap + 8;
    const svg = el("svg", { width: width, height: height, viewBox: `0 0 ${width} ${height}`, class: "chart", role: "img",
      "aria-label": opts.aria || opts.title || "bar chart" }, container);
    const ink = css("--text-primary"), ink2 = css("--text-secondary");
    if (opts.title) el("text", { x: 0, y: 15, class: "chart-title", fill: ink }, svg).textContent = opts.title;
    const maxV = Math.max(...opts.rows.map((r) => r.value), opts.refLine ? opts.refLine.value : 0) * 1.05;
    const X = scale(0, maxV, m.l, width - m.r, false);
    opts.rows.forEach((r, i) => {
      const y = m.t + 4 + i * (rowH + gap);
      el("text", { x: m.l - 8, y: y + rowH / 2 + 4, "text-anchor": "end", class: "bar-label", fill: ink }, svg).textContent = r.label;
      const w = Math.max(2, X(r.value) - m.l);
      const bar = el("path", { d: `M${m.l} ${y} h${w - 4} a4 4 0 0 1 4 4 v${rowH - 8} a4 4 0 0 1 -4 4 h${-(w - 4)} z`, fill: css(r.color) }, svg);
      el("text", { x: m.l + w + 6, y: y + rowH / 2 + 4, class: "bar-value", fill: ink }, svg).textContent = (opts.format || fmt)(r.value);
      bar.addEventListener("pointermove", (ev) => showTip(`<div class="tip-title">${r.label}</div>${r.tip || (opts.format || fmt)(r.value)}`, ev.clientX, ev.clientY));
      bar.addEventListener("pointerleave", hideTip);
    });
    if (opts.refLine) {
      const px = X(opts.refLine.value);
      el("line", { x1: px, x2: px, y1: m.t, y2: height - m.b + 2, stroke: ink2, "stroke-dasharray": "3 3", "stroke-width": 1.4 }, svg);
      el("text", { x: px, y: height - m.b + 16, "text-anchor": "middle", class: "chart-note", fill: ink2 }, svg).textContent = opts.refLine.label;
    }
    if (opts.xLabel) el("text", { x: (m.l + width - m.r) / 2, y: height - 4, "text-anchor": "middle", class: "axis-label", fill: ink2 }, svg).textContent = opts.xLabel;
    return svg;
  }

  global.Charts = { lineChart, barChart, fmt, hideTip };
})(window);
