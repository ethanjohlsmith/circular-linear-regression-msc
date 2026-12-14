/* Builds every figure on the page from assets/data/results.json and from the
   closed-form link functions. */
(function () {
  "use strict";
  const { lineChart, barChart, fmt } = window.Charts;
  const PI = Math.PI;

  // ---------- Normal distribution helpers ----------
  function erf(x) { // Abramowitz & Stegun 7.1.26
    const s = Math.sign(x); x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
  const phi = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * PI);
  function PhiInv(p) { // Acklam's algorithm
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    let q, r;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  const LINKS = {
    arctan: {
      name: "Arctangent", color: "--arctan", dash: null,
      g: (e) => 2 * Math.atan(e), dg: (e) => 2 / (1 + e * e),
      ginv: (t) => Math.tan(t / 2), dginv: (t) => 0.5 / Math.cos(t / 2) ** 2,
    },
    scaled_probit: {
      name: "Scaled probit", color: "--probit", dash: "7 4",
      g: (e) => 2 * PI * (Phi(e) - 0.5), dg: (e) => 2 * PI * phi(e),
      ginv: (t) => PhiInv(t / (2 * PI) + 0.5), dginv: (t) => 1 / (2 * PI * phi(PhiInv(t / (2 * PI) + 0.5))),
    },
  };
  const LINK_KEYS = ["arctan", "scaled_probit"];
  const wrap = (x) => ((((x + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
  const grid = (a, b, n) => Array.from({ length: n }, (_, i) => a + (i * (b - a)) / (n - 1));

  const renderers = [];
  function register(fn) { renderers.push(fn); fn(); }
  let rto;
  window.addEventListener("resize", () => { clearTimeout(rto); rto = setTimeout(() => renderers.forEach((f) => f()), 120); });
  document.addEventListener("themechange", () => renderers.forEach((f) => f()));

  const rad = (v) => fmt(v, 3) + " rad";

  // ---------- Section 2: link-function theory ----------
  function theoryCharts() {
    const eta = grid(-6, 6, 241);
    const th = grid(-PI + 0.02, PI - 0.02, 400);
    const mk = (fx, xs, key, clip) => xs.map((x) => { const y = fx(x); return { x: x, y: clip && Math.abs(y) > clip ? null : y }; });
    const series = (fn, xs, clip, label) => LINK_KEYS.map((k) => ({
      name: LINKS[k].name, color: LINKS[k].color, dash: LINKS[k].dash, points: mk(LINKS[k][fn], xs, k, clip), label: label,
    }));
    const thTicks = [-PI, -PI / 2, 0, PI / 2, PI];
    const thFmt = (v) => ({ "-3.14": "−π", "-1.57": "−π/2", "0": "0", "1.57": "π/2", "3.14": "π" }[v.toFixed(2)] || fmt(v));

    register(() => lineChart(document.getElementById("fig-g"), {
      series: series("g", eta, null, false), title: "Link  g(η)", xLabel: "Linear predictor η", yLabel: "Angle (rad)",
      yDomain: [-PI - 0.2, PI + 0.2], yTicks: thTicks, yTickFormat: thFmt, tipX: (x) => "η = " + fmt(x, 3), tipY: (y) => rad(y),
    }));
    register(() => lineChart(document.getElementById("fig-dg"), {
      series: series("dg", eta, null, false), title: "Forward sensitivity  g′(η)", xLabel: "Linear predictor η", yLabel: "g′(η)",
      yDomain: [0, 2.7], tipX: (x) => "η = " + fmt(x, 3), hlines: [],
    }));
    register(() => lineChart(document.getElementById("fig-ginv"), {
      series: series("ginv", th, 8, false), title: "Inverse link  g⁻¹(θ)", xLabel: "Centred angle θ (rad)", yLabel: "η",
      xTicks: thTicks, xTickFormat: thFmt, yDomain: [-8, 8], tipX: (x) => "θ = " + fmt(x, 3) + " rad",
    }));
    const th2 = grid(-PI + 0.004, PI - 0.004, 600);
    register(() => lineChart(document.getElementById("fig-dginv"), {
      series: series("dginv", th2, null, false), title: "Inverse sensitivity  (g⁻¹)′(θ)  — log scale", xLabel: "Centred angle θ (rad)",
      yLabel: "(g⁻¹)′(θ)", yLog: true, xTicks: thTicks, xTickFormat: thFmt, yDomain: [0.3, 3e5],
      tipX: (x) => "θ = " + fmt(x, 3) + " rad",
    }));
  }

  // ---------- Section 4: sensitivity regions ----------
  function regionChart(sim) {
    const eta = grid(-2.5, 5, 301);
    const P = sim.principal, A = sim.alternative;
    const r = (c) => [c.a - 1.96 * c.b, c.a + 1.96 * c.b];
    const [p0, p1] = r(P), [a0, a1] = r(A);
    register(() => lineChart(document.getElementById("fig-regions"), {
      series: LINK_KEYS.map((k) => ({ name: LINKS[k].name, color: LINKS[k].color, dash: LINKS[k].dash, label: true, labelAt: k === "arctan" ? 1.6 : 0.6,
        labelDy: k === "arctan" ? -10 : -8,
        points: eta.map((e) => ({ x: e, y: LINKS[k].dg(e) })) })),
      bands: [
        { x0: p0, x1: p1, label: "Principal (95% of η)", color: "--band" },
        { x0: a0, x1: a1, label: "Alternative (95% of η)", color: "--band-2" },
      ],
      xLabel: "Linear predictor η = a + bx", yLabel: "Forward sensitivity g′(η)", yDomain: [0, 2.8],
      tipX: (x) => "η = " + fmt(x, 3), height: 300,
    }));
  }

  // ---------- Section 4: simulation explorer ----------
  const METRICS = {
    amdae_x: { label: "AMdAEₓ — typical inverse error", short: "AMdAEₓ", log: false, mcse: "mcse_amdae_x" },
    amse_x: { label: "AMSEₓ — average squared inverse error (log)", short: "AMSEₓ", log: true, mcse: "mcse_amse_x" },
    amcl: { label: "AMCL — forward prediction loss", short: "AMCL", log: false, mcse: "mcse_amcl" },
    mse_b: { label: "MSE of slope estimate b̂ (log)", short: "MSE(b̂)", log: true },
    mse_mu: { label: "MSE of baseline direction μ̂ (log)", short: "MSE(μ̂)", log: true },
    mse_a: { label: "MSE of intercept â (log)", short: "MSE(â)", log: true },
  };
  function explorer(sim) {
    const state = { config: "principal", truth: "arctan", metric: "amdae_x" };
    const root = document.getElementById("explorer");
    const ctrls = root.querySelectorAll("[data-ctl]");
    ctrls.forEach((c) => c.addEventListener("change", () => { state[c.dataset.ctl] = c.value; draw(); }));
    const panels = root.querySelectorAll(".panel-grid > div");
    const kappas = [0.5, 1, 2, 5];
    const ns = [25, 50, 100, 200, 400, 800, 1600, 3200];
    function draw() {
      const rows = sim[state.config].rows.filter((r) => r.true_link === state.truth);
      const M = METRICS[state.metric];
      kappas.forEach((k, i) => {
        const series = LINK_KEYS.map((fl) => ({
          name: LINKS[fl].name + " fit" + (fl === state.truth ? " (correct)" : ""),
          color: LINKS[fl].color, dash: LINKS[fl].dash, markers: true,
          points: ns.map((n) => {
            const r = rows.find((q) => q.n === n && q.kappa === k && q.fitted_link === fl);
            return { x: n, y: r ? r[state.metric] : null, row: r };
          }),
        }));
        lineChart(panels[i], {
          series: series, title: "κ = " + k, xLog: true, yLog: M.log, xTicks: [25, 100, 400, 1600], xTickFormat: (v) => String(v),
          xLabel: i >= 2 ? "Training sample size n" : null, yLabel: i % 2 === 0 ? M.short : null, height: 220,
          tipX: (x) => "n = " + x + ", κ = " + k,
          tipY: (y, p) => fmt(y, 4) + (M.mcse && p.row ? ` <span class="muted">± ${fmt(p.row[M.mcse], 2)}</span>` : ""),
          snapTol: 40,
        });
      });
      const cfg = sim[state.config];
      document.getElementById("explorer-caption").innerHTML =
        `${METRICS[state.metric].label}. Data generated with the <b>${LINKS[state.truth].name.toLowerCase()}</b> link, ` +
        `(μ, a, b) = (${cfg.mu}, ${cfg.a}, ${cfg.b}), X ~ N(0, 1), 1000 Monte Carlo replicates per point, n<sub>test</sub> = 1000. ` +
        (M.mcse ? "Hover for the value ± Monte Carlo standard error." : "Hover for values.");
      renderTable(rows, M);
    }
    function renderTable(rows, M) {
      const t = document.getElementById("explorer-table");
      let h = `<thead><tr><th>κ</th><th>n</th>${LINK_KEYS.map((k) => `<th>${LINKS[k].name}</th>`).join("")}</tr></thead><tbody>`;
      kappas.forEach((k) => ns.forEach((n) => {
        const v = LINK_KEYS.map((fl) => rows.find((q) => q.n === n && q.kappa === k && q.fitted_link === fl));
        const vals = v.map((r) => (r ? r[state.metric] : NaN));
        const best = Math.min(...vals);
        h += `<tr><td>${k}</td><td>${n}</td>${vals.map((x) => `<td class="${x === best ? "best" : ""}">${fmt(x, 4)}</td>`).join("")}</tr>`;
      }));
      t.innerHTML = h + "</tbody>";
    }
    register(draw);
  }

  // ---------- Section 5: applications ----------
  function appCharts(key, app) {
    const xs = app.points.map((p) => p.x);
    const lo = Math.min(...xs), hi = Math.max(...xs), pad = (hi - lo) * 0.08;
    const xg = grid(lo - pad, hi + pad, 400);
    const curve = (k) => {
      const p = app.params.find((q) => q.link === k);
      let prev = null;
      return xg.map((x) => {
        const y = wrap(p.mu_hat + LINKS[k].g(p.a_hat + p.b_hat * x));
        const gap = prev !== null && Math.abs(y - prev) > PI;
        prev = y;
        return gap ? { x: x, y: y, gap: true } : { x: x, y: y };
      });
    };
    // break the path at wraps by inserting null points
    const withBreaks = (pts) => {
      const out = [];
      pts.forEach((p) => { if (p.gap) out.push({ x: p.x, y: null }); out.push({ x: p.x, y: p.y }); });
      return out;
    };
    const thFmt = (v) => ({ "-3.14": "−π", "-1.57": "−π/2", "0": "0", "1.57": "π/2", "3.14": "π" }[v.toFixed(2)] || fmt(v));
    register(() => lineChart(document.getElementById(`fig-${key}-fit`), {
      series: [
        { name: "Observed", color: "--text-secondary", kind: "points", points: app.points.map((p) => ({ x: p.x, y: p.theta })), r: 4 },
        ...LINK_KEYS.map((k) => ({ name: LINKS[k].name, color: LINKS[k].color, dash: LINKS[k].dash, points: withBreaks(curve(k)), noTip: true })),
      ],
      snap: "nearest", yDomain: [-PI - 0.15, PI + 0.15], yTicks: [-PI, -PI / 2, 0, PI / 2, PI], yTickFormat: thFmt,
      xLabel: app.x_name + (app.x_unit ? ` (${app.x_unit})` : ""), yLabel: app.theta_name + " (rad)", height: 300,
      tipNearest: (p) => `<div class="tip-title">Observation</div>x = ${fmt(p.x, 3)}<br>θ = ${fmt(p.y, 3)} rad`,
    }));
    const loo = (k) => app.performance.find((r) => r.link === k && r.evaluation === "LOOCV");
    register(() => barChart(document.getElementById(`fig-${key}-mse`), {
      title: "Leave-one-out inverse-prediction MSE",
      rows: [
        ...LINK_KEYS.map((k) => ({ label: LINKS[k].name, value: loo(k).MSE_x, color: LINKS[k].color })),
        { label: "Training mean", value: app.loocv_baseline.MSE_x, color: "--baseline", tip: "Model-free baseline: predict the training-fold mean of x" },
      ],
      format: (v) => fmt(v, 3), labelWidth: 112,
    }));
    register(() => barChart(document.getElementById(`fig-${key}-mcl`), {
      title: "Leave-one-out forward MCL",
      rows: [
        ...LINK_KEYS.map((k) => ({ label: LINKS[k].name, value: loo(k).MCL, color: LINKS[k].color })),
        { label: "Circular mean", value: app.loocv_baseline.MCL, color: "--baseline", tip: "Model-free baseline: predict the training-fold circular mean" },
      ],
      format: (v) => fmt(v, 3), labelWidth: 112,
    }));
    const t = document.getElementById(`tbl-${key}`);
    const row = (k, ev) => app.performance.find((r) => r.link === k && r.evaluation === ev);
    let h = "<thead><tr><th></th><th colspan=3>In-sample</th><th colspan=3>LOOCV</th></tr><tr><th>Link</th><th>MCL</th><th>MdAEₓ</th><th>MSEₓ</th><th>MCL</th><th>MdAEₓ</th><th>MSEₓ</th></tr></thead><tbody>";
    const best = {};
    ["In-sample", "LOOCV"].forEach((ev) => ["MCL", "MdAE_x", "MSE_x"].forEach((m) => { best[ev + m] = Math.min(...LINK_KEYS.map((k) => row(k, ev)[m])); }));
    LINK_KEYS.forEach((k) => {
      h += `<tr><td><span class="sw" style="background:var(${LINKS[k].color})"></span>${LINKS[k].name}</td>`;
      ["In-sample", "LOOCV"].forEach((ev) => ["MCL", "MdAE_x", "MSE_x"].forEach((m) => {
        const v = row(k, ev)[m];
        h += `<td class="${v === best[ev + m] ? "best" : ""}">${v.toFixed(4)}</td>`;
      }));
      h += "</tr>";
    });
    h += `<tr class="baseline-row"><td>Baseline</td><td>–</td><td>–</td><td>–</td><td>${app.loocv_baseline.MCL.toFixed(4)}</td><td>–</td><td>${app.loocv_baseline.MSE_x.toFixed(4)}</td></tr>`;
    t.innerHTML = h + "</tbody>";
  }

  // ---------- Stat tiles ----------
  function tiles(d) {
    const c = d.convergence;
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    set("stat-runs", (c.total_runs / 1e6).toFixed(1) + "M");
    set("stat-configs", String(c.configurations * 2));
    const f = d.applications.flywheels.performance;
    const a = f.find((r) => r.link === "arctan" && r.evaluation === "LOOCV").MSE_x;
    const s = f.find((r) => r.link === "scaled_probit" && r.evaluation === "LOOCV").MSE_x;
    set("stat-reduction", Math.round((1 - s / a) * 100) + "%");
  }

  // ---------- Theme toggle ----------
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) { /* ignore */ }
    document.dispatchEvent(new Event("themechange"));
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => document.dispatchEvent(new Event("themechange")));

  theoryCharts();
  fetch("assets/data/results.json")
    .then((r) => r.json())
    .then((d) => {
      tiles(d);
      regionChart(d.simulation);
      explorer(d.simulation);
      appCharts("flywheels", d.applications.flywheels);
      appCharts("honey", d.applications.honey);
    })
    .catch((e) => {
      console.error(e);
      document.querySelectorAll(".needs-data").forEach((n) => { n.innerHTML = '<p class="muted">Results could not be loaded. Serve this folder over HTTP (e.g. GitHub Pages) rather than opening the file directly.</p>'; });
    });
})();
