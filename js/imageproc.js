/* Ultrasound > Image Processing (group 18).
   Left: educational content from "Ultrasound Image Processing" (PDF) with its matching images.
   Centre: interactive simulator (real processing in js/ipalgos.js). Right: metrics. Bottom: four pipeline stages. */
import * as A from "./ipalgos.js";

const IMG_SRC = "images/ip-original.jpg", MATLAB_SRC = "images/ip-matlab-figure.jpg";
const MATLAB_CODE = `% 1. Read the ultrasound image
I = imread('ltrasound . jpg');
% Convert to grayscale if needed
if size(I,3) == 3
 I = rgb2gray(I);
end

% 2. Noise Reduction
filtered = medfilt2(I,[3 3]);

% 3. Contrast Enhancement
enhanced = adapthisteq(filtered);

% 4. Edge Detection
edges = edge(enhanced,'Canny');

% 5. Display Results
figure;
subplot(2,2,1);
imshow(I);
title('Original Image');

subplot(2,2,2);
imshow(filtered);
title('Noise Reduction');

subplot(2,2,3);
imshow(enhanced);
title('Image Enhancement');

subplot(2,2,4);
imshow(edges);
title('Edge Detection');`;

/* ---------- algorithms offered by the simulator ---------- */
const ALGS = {
  median: { label: "Median Filter", stage: "noise", note: "Replaces each pixel by the median of its k×k neighbourhood: removes small noise variations while preserving structures. (MATLAB: medfilt2(I,[3 3]))",
    params: [{ k: "k", label: "Window size", min: 3, max: 9, step: 2, def: 3, fmt: (v) => v + "×" + v }] },
  srad: { label: "SRAD (speckle-reducing diffusion)", stage: "noise", slow: true, note: "Yu & Acton (2002): anisotropic diffusion driven by the coefficient of variation, adapted to multiplicative speckle. Demonstration: q0 is estimated automatically each iteration (median of the local coefficient of variation) instead of from a hand-picked homogeneous region. High strength can blur details.",
    params: [{ k: "iter", label: "Iterations", min: 1, max: 100, step: 1, def: 20 }, { k: "lambda", label: "Step (λ)", min: 0.05, max: 1, step: 0.05, def: 0.5, fmt: (v) => v.toFixed(2) }] },
  clahe: { label: "CLAHE (adaptive histogram equalization)", stage: "enh", note: "Contrast-Limited Adaptive Histogram Equalization: equalises the histogram in tiles, clips it, and blends neighbouring tiles. (MATLAB: adapthisteq, 8×8 tiles, ClipLimit 0.01)",
    params: [{ k: "tiles", label: "Tiles (grid)", min: 2, max: 16, step: 1, def: 8, fmt: (v) => v + "×" + v }, { k: "clip", label: "Clip limit", min: 0.002, max: 0.2, step: 0.002, def: 0.01, fmt: (v) => v.toFixed(3) }] },
  sobel: { label: "Sobel", stage: "edge", note: "First derivative, 3×3 kernel. Picks up noise as edges because edges and noise are both high frequencies.", params: "grad" },
  prewitt: { label: "Prewitt", stage: "edge", note: "First derivative, 3×3 kernel. Computationally simpler and slightly noisier than Sobel.", params: "grad" },
  roberts: { label: "Roberts", stage: "edge", note: "First derivative, 2×2 kernel. Simple and fast, yet sensitive to noise.", params: "grad" },
  log: { label: "LoG (Laplacian of Gaussian)", stage: "edge", note: "Second derivative after Gaussian smoothing (zero crossings) to reduce noise sensitivity; loses edge orientation accuracy at corners and curves.",
    params: [{ k: "sigma", label: "Gaussian σ", min: 0.5, max: 5, step: 0.1, def: 2, fmt: (v) => v.toFixed(1) }, { k: "sens", label: "Threshold (× auto)", min: 0.3, max: 3, step: 0.05, def: 1, fmt: (v) => v.toFixed(2) }] },
  canny: { label: "Canny", stage: "edge", note: "Smoothing, gradient, non-maximum suppression (thin edges) and two thresholds (hysteresis): weak edges are kept only when connected to strong edges. (MATLAB: edge(enhanced,'Canny'))",
    params: [{ k: "sigma", label: "Gaussian σ", min: 0.5, max: 4, step: 0.1, def: 1.4, fmt: (v) => v.toFixed(1) }, { k: "high", label: "High threshold (% pixels not edges)", min: 50, max: 99, step: 1, def: 70, fmt: (v) => v + " %" }, { k: "low", label: "Low / high ratio", min: 0.1, max: 0.9, step: 0.05, def: 0.4, fmt: (v) => v.toFixed(2) }] }
};
const GRAD = [{ k: "sens", label: "Threshold (× auto)", min: 0.3, max: 3, step: 0.05, def: 1, fmt: (v) => v.toFixed(2) }, { k: "thin", label: "Thin edges", type: "check", def: true }];
for (const a of Object.values(ALGS)) if (a.params === "grad") a.params = GRAD;
const defaults = () => { const P = {}; for (const [n, a] of Object.entries(ALGS)) { P[n] = {}; a.params.forEach((p) => { P[n][p.k] = p.def; }); } return P; };

/* reported in the PDF (phantom simulation, mean of 20 test images) - shown, not recomputed */
const REPORTED = [["Sobel, raw image", 0.40, "P 0.34 · R 0.49"], ["Sobel + SRAD (60 iter)", 0.67, "P 0.63 · R 0.71"], ["Canny, raw image", 0.73, "P 0.86 · R 0.63"], ["Canny + SRAD (20 iter)", 0.75, "P 0.77 · R 0.73"], ["Canny + SRAD (100 iter)", 0.58, ""]];

/* ---------- state ---------- */
let root = null, viewerEl = null, modal = null, escFn = null, token = 0, busy = false, tab = 0, refsDirty = true, refsRunning = false;
const S = { w: 0, h: 0, orig: null, origCv: null, custom: false, noise: "median", edge: "canny", sel: "median", raw: false, auto: false, view: "wipe", P: defaults() };
const R = { noise: null, enh: null, edge: null };    /* current pipeline results {img, cv, ms, label, meta} */
const REF = {};                                      /* reference results with default settings, used next to the explanations */
let last = null;                                     /* last run: {stage, alg, inp, out} */

/* ---------- helpers ---------- */
const $ = (s) => root.querySelector(s);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : "∞");
function toCanvas(img, w, h) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const id = cv.getContext("2d").createImageData(w, h);
  for (let i = 0, j = 0; i < img.length; i++, j += 4) { const v = img[i]; id.data[j] = id.data[j + 1] = id.data[j + 2] = v; id.data[j + 3] = 255; }
  cv.getContext("2d").putImageData(id, 0, 0);
  return cv;
}
const mk = (img, extra) => Object.assign({ img, cv: toCanvas(img, S.w, S.h) }, extra);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
function paintTo(canvas, cv) {
  if (!canvas || !cv) return;
  if (canvas.width !== cv.width && !canvas.dataset.small) { canvas.width = cv.width; canvas.height = cv.height; }
  if (canvas.dataset.small) { canvas.width = 320; canvas.height = Math.round(320 * cv.height / cv.width); }
  canvas.getContext("2d").drawImage(cv, 0, 0, canvas.width, canvas.height);
}

/* ---------- pipeline (same order as the MATLAB code: median -> CLAHE -> edge) ---------- */
function setProgress(f) { const p = $("#ipProg"); if (p) { p.hidden = f == null; p.value = f || 0; } }
async function calcNoise(tk) {
  const t0 = performance.now(), a = S.noise, P = S.P[a];
  let img;
  if (a === "median") img = A.median(S.orig, S.w, S.h, P.k);
  else { img = await A.srad(S.orig, S.w, S.h, P.iter, P.lambda, setProgress, () => tk !== token); setProgress(null); if (!img) return false; }
  R.noise = mk(img, { ms: performance.now() - t0, alg: a, label: a === "median" ? `Median filter ${P.k}×${P.k}` : `SRAD ${P.iter} iterations, λ=${P.lambda}` });
  return true;
}
function calcEnh() {
  const t0 = performance.now(), P = S.P.clahe;
  R.enh = mk(A.clahe(R.noise.img, S.w, S.h, P.tiles, P.clip), { ms: performance.now() - t0, alg: "clahe", label: `CLAHE ${P.tiles}×${P.tiles}, clip ${P.clip}` });
}
function edgeOn(src, alg, P) {
  if (alg === "canny") return A.canny(src, S.w, S.h, P.sigma, P.high, P.low);
  if (alg === "log") return A.logEdge(src, S.w, S.h, P.sigma, P.sens);
  return A.gradientEdge(src, S.w, S.h, alg, P.sens, P.thin);
}
function calcEdge() {
  const t0 = performance.now(), a = S.edge, P = S.P[a], r = edgeOn(S.raw ? S.orig : R.enh.img, a, P);
  R.edge = mk(r.img, { ms: performance.now() - t0, alg: a, count: r.count, r, label: ALGS[a].label + (S.raw ? " on the RAW image" : "") });
}
async function computeFrom(stage, tk) {
  if (stage === "noise") { if (!(await calcNoise(tk))) return false; }
  if (stage === "noise" || stage === "enh") calcEnh();
  calcEdge(); finalVer++;
  return true;
}
const inputOf = (stage) => (stage === "noise" ? S.origRes : stage === "enh" ? R.noise : S.raw ? S.origRes : R.enh);
const outputOf = (stage) => R[stage];

async function run(alg) {
  if (!S.orig) return;
  const tk = ++token, def = ALGS[alg];
  S.sel = alg;
  if (def.stage === "noise") S.noise = alg;
  if (def.stage === "edge") S.edge = alg;
  setBusy(true); setProgress(def.slow ? 0 : null);
  await nextFrame();
  try {
    if (!(await computeFrom(def.stage, tk))) return;
    if (tk !== token) return;
    last = { stage: def.stage };
    refresh();
  } finally { if (tk === token) { setBusy(false); setProgress(null); } }
}
function setBusy(b) { busy = b; const r = $("#ipRun"); if (r) { r.disabled = b; r.textContent = b ? "Processing…" : "▶ Run processing"; } }

/* ---------- display (everything is drawn inside the large window) ---------- */
let finalVer = 0, finalShown = -1;
function refresh() {
  if (!root) return;
  S.origRes = S.origRes || { img: S.orig, cv: S.origCv, label: "Original image" };
  root.querySelectorAll("canvas[data-stage]").forEach((c) => {
    const r = c.dataset.stage === "orig" ? S.origRes : R[c.dataset.stage];
    paintTo(c, r && r.cv);
  });
  const caps = { orig: S.custom ? "Your own image (grayscale)" : "Original ultrasound image (from the PDF)", noise: R.noise && R.noise.label, enh: R.enh && R.enh.label, edge: R.edge && R.edge.label };
  Object.entries(caps).forEach(([k, v]) => { const e = root.querySelector(`[data-cap="${k}"]`); if (e) e.textContent = v || ""; });
  if ($("#ipBefore") && last) { showCompare(); showMetrics(); drawParams(); }
  if ($("#ipFinal")) showFinal();
  if ($("#ipOrigStats")) showOrigStats();
}
function showCompare() {
  const st = last.stage, inp = inputOf(st), out = outputOf(st);
  if (!inp || !out) return;
  paintTo($("#ipBefore"), inp.cv); paintTo($("#ipAfter"), out.cv);
  const names = { noise: "Original image", enh: R.noise.label, edge: S.raw ? "Original image (raw)" : R.enh.label };
  $("#ipBeforeCap").textContent = "Before: " + names[st];
  $("#ipAfterCap").textContent = "After: " + out.label;
}
function cmpMetrics(inp, out) {
  if (out._m && out._mi === inp) return out._m;
  const m = A.mse(inp.img, out.img);
  out._m = { mse: m, psnr: A.psnr(m), ssim: A.ssim(inp.img, out.img, S.w, S.h) }; out._mi = inp;
  return out._m;
}
function metricRows() {
  const st = last.stage, inp = inputOf(st), out = outputOf(st), rows = [];
  const row = (n, x, y, d = 2) => rows.push(`<tr><th>${n}</th><td>${fmt(x, d)}</td><td>${fmt(y, d)}</td></tr>`);
  if (st === "edge") {
    const n = S.w * S.h, m = out.r;
    rows.push(`<tr><th>Edge pixels</th><td colspan="2">${out.count.toLocaleString()}</td></tr>`);
    rows.push(`<tr><th>Edge density</th><td colspan="2">${fmt(100 * out.count / n, 2)} % of pixels</td></tr>`);
    rows.push(m.high !== undefined ? `<tr><th>Hysteresis thresholds</th><td colspan="2">high ${fmt(m.high, 1)} · low ${fmt(m.low, 1)}</td></tr>` : `<tr><th>Threshold</th><td colspan="2">${fmt(m.thr, 1)}</td></tr>`);
    rows.push(`<tr><th>Edge F1</th><td colspan="2">needs a known true boundary (phantom only) — see Final Comparison</td></tr>`);
  } else {
    const a = A.stats(inp.img, S.w, S.h), b = A.stats(out.img, S.w, S.h), c = cmpMetrics(inp, out);
    row("Mean", a.mean, b.mean, 1); row("Std. dev. (contrast)", a.std, b.std, 1); row("Mean / Std (global)", a.snr, b.snr);
    row("Entropy (bits)", a.entropy, b.entropy); row("Noise proxy (mean |Laplacian|)", a.noise, b.noise);
    rows.push(`<tr><th>MSE (before vs after)</th><td colspan="2">${fmt(c.mse, 2)}</td></tr><tr><th>PSNR (before vs after)</th><td colspan="2">${fmt(c.psnr, 1)} dB</td></tr><tr><th>SSIM (before vs after)</th><td colspan="2">${fmt(c.ssim, 3)}</td></tr>`);
  }
  rows.push(`<tr><th>Processing time</th><td colspan="2">${fmt(out.ms, 0)} ms</td></tr>`);
  return rows.join("");
}
function showMetrics() {
  const st = last.stage, head = st === "edge" ? "" : "<thead><tr><th></th><th>Before</th><th>After</th></tr></thead>";
  $("#ipMetrics").innerHTML = `<h5>${esc(outputOf(st).label)}</h5><table class="ip-tbl">${head}<tbody>${metricRows()}</tbody></table><p class="ip-muted ip-small">Computed on this image only. MSE/PSNR/SSIM compare the two stages, not a ground truth.</p>`;
}
function markDirty() { const h = $("#ipHint"); if (h && !S.auto) h.textContent = "Settings changed — press ▶ Run processing to apply them."; }

/* ---------- parameter controls ---------- */
function drawParams() {
  const alg = S.sel, def = ALGS[alg], box = $("#ipParams");
  if (!box) return;
  $("#ipAlg").value = alg;
  $("#ipNote").textContent = def.note;
  box.textContent = "";
  def.params.forEach((p) => {
    const lab = document.createElement("label"), v = S.P[alg][p.k], go = () => { if (S.auto && !def.slow) run(alg); else markDirty(); };
    if (p.type === "check") {
      lab.className = "ip-chk"; lab.innerHTML = `<input type="checkbox"> ${p.label}`;
      const i = lab.querySelector("input"); i.checked = v; i.onchange = () => { S.P[alg][p.k] = i.checked; go(); };
    } else {
      lab.innerHTML = `<span>${p.label}</span><output></output><input type="range" min="${p.min}" max="${p.max}" step="${p.step}">`;
      const i = lab.querySelector("input"), o = lab.querySelector("output"), f = p.fmt || String;
      i.value = v; o.textContent = f(v);
      i.oninput = () => { S.P[alg][p.k] = +i.value; o.textContent = f(+i.value); };
      i.onchange = go;
    }
    box.appendChild(lab);
  });
  const rr = $("#ipRaw"); if (rr) rr.checked = S.raw;
}

/* ---------- Live Lab: operations applied one after another to the main image ---------- */
const rng = (k, label, min, max, step, def, f) => ({ k, label, min, max, step, def, fmt: f });
const LOPS = {
  noise: { label: "Noise reduction", slow: true, note: "SRAD speckle-reducing diffusion: smooths the grainy speckle inside tissue while trying to keep boundaries.", params: [rng("iter", "Iterations", 3, 60, 1, 15), rng("lambda", "Step (λ)", 0.05, 1, 0.05, 0.5, (v) => v.toFixed(2))] },
  median: { label: "Median filter", note: "Each pixel becomes the median of its k×k neighbourhood: removes isolated noise and keeps edges.", params: [rng("k", "Window size", 3, 9, 2, 3, (v) => v + "×" + v)] },
  gauss: { label: "Gaussian blur", note: "Weighted average with a Gaussian kernel: smoother, less noise, but less sharp.", params: [rng("sigma", "Sigma (blur radius)", 0.5, 6, 0.1, 1.5, (v) => v.toFixed(1))] },
  sharpen: { label: "Sharpening", note: "Unsharp masking: adds back the difference between the image and its blurred copy, so edges and detail stand out (noise is enhanced too).", params: [rng("amount", "Amount", 0.2, 4, 0.1, 1.2, (v) => v.toFixed(1)), rng("sigma", "Radius (σ)", 0.5, 4, 0.1, 1.5, (v) => v.toFixed(1))] },
  contrast: { label: "Contrast", note: "Stretches grey levels around the mean: factor > 1 separates structures more, < 1 flattens them.", params: [rng("factor", "Factor", 0.4, 3, 0.05, 1.5, (v) => "×" + v.toFixed(2))] },
  bright: { label: "Brightness", note: "Adds a constant to every pixel (clipped to 0–255).", params: [rng("delta", "Shift", -100, 100, 5, 40, (v) => (v > 0 ? "+" : "") + v)] },
  histeq: { label: "Histogram equalization", note: "Global equalization: spreads the grey levels over the whole range using the cumulative histogram.", params: [] },
  clahe: { label: "CLAHE", note: "Contrast-limited adaptive histogram equalization, tile by tile (the method of the PDF).", params: [rng("tiles", "Tiles (grid)", 2, 16, 1, 8, (v) => v + "×" + v), rng("clip", "Clip limit", 0.002, 0.2, 0.002, 0.01, (v) => v.toFixed(3))] },
  sobel: { label: "Edge detection (Sobel)", note: "Gradient magnitude with the Sobel 3×3 kernels, thresholded: marks boundaries (also noise, so denoise first).", params: [rng("sens", "Threshold (× auto)", 0.3, 3, 0.05, 1, (v) => v.toFixed(2))] },
  canny: { label: "Edge detection (Canny)", note: "Smoothing, gradient, non-maximum suppression and hysteresis thresholds: thin, connected boundaries.", params: [rng("sigma", "Gaussian σ", 0.5, 4, 0.1, 1.4, (v) => v.toFixed(1)), rng("high", "High threshold (% not edges)", 50, 99, 1, 70, (v) => v + " %")] }
};
const Ldefaults = () => { const P = {}; for (const [n, o] of Object.entries(LOPS)) { P[n] = {}; o.params.forEach((p) => { P[n][p.k] = p.def; }); } return P; };
const L = { steps: [], sel: "median", P: Ldefaults(), tk: 0, busy: false };
const lbase = () => S.origRes || { img: S.orig, cv: S.origCv, label: "Original image" };
const lcur = () => (L.steps.length ? L.steps[L.steps.length - 1].out : lbase());
const lsum = (op, P) => LOPS[op].label + (LOPS[op].params.length ? " (" + LOPS[op].params.map((p) => (p.fmt || String)(P[p.k])).join(", ") + ")" : "");
async function lcompute(op, src, P, tk) {
  const w = S.w, h = S.h;
  switch (op) {
    case "noise": { const r = await A.srad(src, w, h, P.iter, P.lambda, setProgress, () => tk !== L.tk); setProgress(null); return r; }
    case "median": return A.median(src, w, h, P.k);
    case "gauss": return A.gaussian(src, w, h, P.sigma);
    case "sharpen": return A.unsharp(src, w, h, P.amount, P.sigma);
    case "contrast": return A.contrastStretch(src, P.factor);
    case "bright": return A.brightness(src, P.delta);
    case "histeq": return A.histEq(src);
    case "clahe": return A.clahe(src, w, h, P.tiles, P.clip);
    case "sobel": return A.gradientEdge(src, w, h, "sobel", P.sens, true).img;
    case "canny": return A.canny(src, w, h, P.sigma, P.high, 0.4).img;
  }
}
/* apply op to the current image (or, with replace, redo the last step with new settings) */
async function lapply(op, replace) {
  if (!S.orig) return;
  const tk = ++L.tk;
  let input = lcur();
  if (replace && L.steps.length) input = L.steps.length > 1 ? L.steps[L.steps.length - 2].out : lbase();
  const P = Object.assign({}, L.P[op]);
  L.busy = true; if (LOPS[op].slow) setProgress(0); lbusy(); await nextFrame();
  try {
    const img = await lcompute(op, input.img, P, tk);
    if (!img || tk !== L.tk || !root) return;
    if (replace && L.steps.length) L.steps.pop();
    L.steps.push({ op, P, label: lsum(op, P), out: mk(img, { label: lsum(op, P) }) });
    ldraw();
  } finally { if (tk === L.tk) { L.busy = false; setProgress(null); lbusy(); } }
}
function lbusy() { const s = $("#ipLState"); if (s) s.textContent = L.busy ? "Processing…" : ""; root.querySelectorAll(".ip-lops button").forEach((b) => { b.disabled = false; }); }
function lselect(op) { L.sel = op; lparams(); lapply(op, false); }
function lparams() {
  const op = L.sel, def = LOPS[op], box = $("#ipLParams"); if (!box) return;
  root.querySelectorAll(".ip-lops button").forEach((b) => b.classList.toggle("on", b.dataset.op === op));
  $("#ipLNote").textContent = def.note; box.textContent = "";
  def.params.forEach((p) => {
    const lab = document.createElement("label"); lab.innerHTML = `<span>${p.label}</span><output></output><input type="range" min="${p.min}" max="${p.max}" step="${p.step}">`;
    const i = lab.querySelector("input"), o = lab.querySelector("output"), f = p.fmt || String;
    i.value = L.P[op][p.k]; o.textContent = f(+i.value);
    i.oninput = () => { L.P[op][p.k] = +i.value; o.textContent = f(+i.value); if (!def.slow) lslider(op); };
    i.onchange = () => { L.P[op][p.k] = +i.value; if (def.slow) lslider(op); };
    box.appendChild(lab);
  });
  if (!def.params.length) box.innerHTML = '<span class="ip-muted ip-small">No settings for this operation.</span>';
}
function lslider(op) { const last = L.steps[L.steps.length - 1]; lapply(op, !!(last && last.op === op)); }
function ldraw() {
  if (!$("#ipLops")) return;
  const b = lbase(), c = lcur();
  paintTo($("#ipBefore"), b.cv); paintTo($("#ipAfter"), c.cv);
  $("#ipBeforeCap").textContent = "Before: original image";
  $("#ipAfterCap").textContent = "After: " + (L.steps.length ? L.steps.length + " operation" + (L.steps.length > 1 ? "s" : "") : "no operation yet");
  $("#ipChain").innerHTML = L.steps.length ? "Applied in order: " + L.steps.map((s, i) => `<span class="ip-chip">${i + 1}. ${esc(s.label)}</span>`).join(" → ") : '<span class="ip-muted">No operation applied yet — choose one above. Each new operation works on the result of the previous one.</span>';
  $("#ipUndo").disabled = !L.steps.length;
  const s0 = A.stats(b.img, S.w, S.h), s1 = A.stats(c.img, S.w, S.h), m = L.steps.length ? A.mse(b.img, c.img) : 0;
  const row = (n, a, v, d = 2) => `<tr><th>${n}</th><td>${fmt(a, d)}</td><td>${fmt(v, d)}</td></tr>`;
  $("#ipMetrics").innerHTML = `<table class="ip-tbl"><thead><tr><th></th><th>Original</th><th>Current</th></tr></thead><tbody>${row("Mean (brightness)", s0.mean, s1.mean, 1)}${row("Std. dev. (contrast)", s0.std, s1.std, 1)}${row("Entropy (bits)", s0.entropy, s1.entropy)}${row("Noise proxy (mean |Laplacian|)", s0.noise, s1.noise)}<tr><th>MSE / PSNR vs original</th><td colspan="2">${L.steps.length ? fmt(m, 1) + " / " + fmt(A.psnr(m), 1) + " dB" : "—"}</td></tr></tbody></table>`;
}
const liveWork = () => `<div class="ip-sim"><div class="ip-lops" id="ipLops">${Object.entries(LOPS).map(([k, o]) => `<button type="button" class="ip-btn" data-op="${k}">${o.label}</button>`).join("")}</div>
  <p class="ip-note" id="ipLNote"></p><div class="ip-params" id="ipLParams"></div><progress id="ipProg" max="1" value="0" hidden></progress>
  <div class="ip-chain" id="ipChain"></div>
  <div class="ip-viewbar"><div class="ip-seg" role="group" aria-label="Before / After"><button type="button" data-v="wipe">Before / After slider</button><button type="button" data-v="side">Side by side</button><button type="button" data-v="after">Result only</button></div>
    <div class="ip-btns"><button type="button" class="ip-btn" id="ipUndo">↶ Undo last</button><button type="button" class="ip-btn" id="ipLReset">↺ Reset to original</button><button type="button" class="ip-btn" id="ipEnlarge">⤢ Enlarge</button></div></div>
  <div class="ip-cmp" id="ipCmp" data-view="${S.view}"><div class="ip-pane ip-pb"><canvas id="ipBefore" title="Click to enlarge"></canvas><span class="ip-tag" id="ipBeforeCap"></span></div>
    <div class="ip-pane ip-pa"><canvas id="ipAfter" title="Click to enlarge"></canvas><span class="ip-tag ip-tag-r" id="ipAfterCap"></span></div>
    <input type="range" min="0" max="100" value="50" id="ipWipe" aria-label="Compare before and after"></div>
  <span class="ip-small ip-muted" id="ipLState"></span><div id="ipMetrics" class="ip-metrics"></div></div>`;
const liveText = () => `<p>Free practice area. Click an operation and it is applied <b>immediately</b> to the ultrasound image shown on the right; the pixel values really change. Click another operation and it is applied to the <b>result of the previous one</b>, so you can build your own pipeline, for example <i>Median filter → CLAHE → Edge detection (Canny)</i>, the sequence of the PDF.</p>
  <ul><li><b>Noise reduction / Median filter / Gaussian blur</b> reduce speckle noise; the median keeps edges better, the Gaussian blurs them.</li><li><b>Sharpening</b> enhances edges and fine detail (and noise).</li><li><b>Contrast, Brightness, Histogram equalization, CLAHE</b> change how well structures separate from the background.</li><li><b>Edge detection</b> marks boundaries; the result is a binary edge map, so it is usually the last step.</li></ul>
  <p>Move a slider after an operation to redo that operation with new settings. <b>Undo last</b> removes the last operation, <b>Reset</b> restores the original image, and the <b>Before / After</b> views compare the original with the current result.</p>`;

/* ---------- Original Image / Final Comparison panels ---------- */
function showOrigStats() {
  const s = A.stats(S.orig, S.w, S.h);
  $("#ipOrigStats").innerHTML = `<table class="ip-tbl"><tbody><tr><th>Size</th><td>${S.w} × ${S.h} px</td></tr><tr><th>Mean</th><td>${fmt(s.mean, 1)}</td></tr><tr><th>Std. dev. (contrast)</th><td>${fmt(s.std, 1)}</td></tr><tr><th>Entropy</th><td>${fmt(s.entropy, 2)} bits</td></tr><tr><th>Noise proxy (mean |Laplacian|)</th><td>${fmt(s.noise, 2)}</td></tr></tbody></table>`;
}
const GLOSSARY = [
  ["MSE", "full-reference", "Computed live between stages (not against a true image)", "Used by Rafati et al.; Sobel equal or better in carotid MSE (9 of 10 subjects). No other value given"],
  ["PSNR", "full-reference", "Computed live between stages", "Carotid: Sobel equal or better in 7 of 10 subjects. No other value given"],
  ["SSIM", "full-reference", "Computed live between stages (7×7 window)", "Named in the PDF; no value reported"],
  ["LPIPS", "full-reference", "Not computed (needs a trained network)", "Named in the PDF; no value reported"],
  ["Speckle SNR", "no-reference", "Global mean/std shown as a rough proxy only", "1.90 → 3.66 (SRAD, 100 iterations; simulation)"],
  ["CNR", "no-reference", "Not computed (needs two chosen regions)", "1.81 → 3.44 (SRAD, 100 iterations; simulation)"],
  ["Region contrast", "no-reference", "Not computed (needs a chosen region)", "Named in the PDF; no value reported"],
  ["SMPI", "blind", "Not computed", "Named in the PDF; no value reported"],
  ["Edge F1", "needs known boundaries", "Not computed: real images have no known true edge", "See the bars below (phantom simulation)"]
];
async function showFinal() {
  const box = $("#ipFinal"); if (!box || finalShown === finalVer) return;
  finalShown = finalVer;
  box.innerHTML = '<p class="ip-muted">Computing metrics…</p>';
  await nextFrame();
  if (!root || !$("#ipFinal")) return;
  const pairs = [[S.origRes, R.noise, "Original → Noise Reduction"], [R.noise, R.enh, "Noise Reduction → Enhancement"], [S.origRes, R.enh, "Original → Enhancement"]];
  const rows = pairs.map(([a, b, n]) => { const m = cmpMetrics(a, b); return `<tr><th>${n}</th><td>${fmt(m.mse, 1)}</td><td>${fmt(m.psnr, 1)}</td><td>${fmt(m.ssim, 3)}</td></tr>`; }).join("");
  const st = [["Original", S.origRes], ["Noise Reduction", R.noise], ["Enhancement", R.enh]].map(([n, r]) => { const s = A.stats(r.img, S.w, S.h); return `<tr><th>${n}</th><td>${fmt(s.std, 1)}</td><td>${fmt(s.snr, 2)}</td><td>${fmt(s.entropy, 2)}</td></tr>`; }).join("");
  box.innerHTML = `<h5>Measured here on this image</h5>
    <table class="ip-tbl"><thead><tr><th></th><th>MSE</th><th>PSNR dB</th><th>SSIM</th></tr></thead><tbody>${rows}</tbody></table>
    <table class="ip-tbl"><thead><tr><th></th><th>Std. dev.</th><th>Mean/Std</th><th>Entropy</th></tr></thead><tbody>${st}</tbody></table>
    <p class="ip-muted ip-small">Edge detection (${esc(R.edge.label)}): ${R.edge.count.toLocaleString()} edge pixels, ${fmt(100 * R.edge.count / (S.w * S.h), 2)} % of the image. MSE/PSNR/SSIM here measure how much each step changed the image; they do not say whether edges are correct.</p>`;
}

/* ---------- reference results (default settings) shown next to the explanations ---------- */
async function computeRefs() {
  if (refsRunning || !S.orig) return;
  refsRunning = true; refsDirty = false;
  const own = S.orig, P = defaults(), w = S.w, h = S.h, mk2 = (img) => ({ img, cv: toCanvas(img, w, h) });
  try {
    const med = A.median(own, w, h, 3), enh = A.clahe(med, w, h, 8, 0.01);
    const set = async (k, f) => { await nextFrame(); if (own !== S.orig) throw 0; REF[k] = mk2(f()); drawRefs(); };
    await set("roberts", () => A.gradientEdge(enh, w, h, "roberts", 1, true).img);
    await set("prewitt", () => A.gradientEdge(enh, w, h, "prewitt", 1, true).img);
    await set("sobel", () => A.gradientEdge(enh, w, h, "sobel", 1, true).img);
    await set("log", () => A.logEdge(enh, w, h, 2, 1).img);
    await set("canny", () => A.canny(enh, w, h, 1.4, 70, 0.4).img);
    await set("sobelRaw", () => A.gradientEdge(own, w, h, "sobel", 1, true).img);
    await set("cannyRaw", () => A.canny(own, w, h, 1.4, 70, 0.4).img);
    await nextFrame();
    const sr = await A.srad(own, w, h, 20, 0.5, null, () => own !== S.orig);
    if (!sr || own !== S.orig) throw 0;
    REF.srad = mk2(sr); drawRefs();
    await set("sobelSrad", () => A.gradientEdge(sr, w, h, "sobel", 1, true).img);
  } catch (e) { if (e !== 0) console.error(e); refsDirty = true; } finally { refsRunning = false; }
}
function drawRefs() { if (!root) return; root.querySelectorAll("canvas[data-ref]").forEach((c) => { const r = REF[c.dataset.ref]; c.dataset.small = "1"; if (r) { paintTo(c, r.cv); c.classList.add("ready"); } }); }

/* ---------- educational content (PDF text, in its original order, with matching images) ---------- */
const fig = (kind, key, cap, extra = "") => `<figure class="ip-fig">${kind === "ref" ? `<canvas data-ref="${key}" data-small="1" data-zoom title="Click to enlarge" aria-label="${esc(cap)}"></canvas>` : kind === "stage" ? `<canvas data-stage="${key}" data-small="1" data-zoom title="Click to enlarge" aria-label="${esc(cap)}"></canvas>` : `<img src="${key}" alt="${esc(cap)}" data-zoom title="Click to enlarge">`}<figcaption>${cap}${extra}</figcaption></figure>`;
const GEN = "<br><em>generated here, not a PDF image</em>";
const PDFIMG = (p) => `<br><em>image from the PDF (page ${p})</em>`;
const li = (label, text, figs = "") => `<li><p><b>${label}</b> ${text}</p>${figs ? `<div class="ip-figs">${figs}</div>` : ""}</li>`;

const TABS = [
  ["Introduction", () => `
    <h4>Ultrasound Image Processing</h4>
    <h5>Introduction</h5>
    <p>Ultrasound imaging is an essential tool in modern healthcare, providing valuable information about the internal organs and tissues of the human body. It is widely used in medical diagnosis due to its safety, portability, and ability to produce real-time images.</p>
    <p>Despite its advantages, ultrasound images may contain speckle noise, poor contrast, and blurred edges, which can reduce the accuracy of visual interpretation. Digital Image Processing provides effective methods to overcome these limitations and improve image quality.</p>
    <p>In this project, different image processing techniques are applied to ultrasound images to achieve better visual quality and clearer details. The processing steps include noise removal, contrast enhancement, and edge detection. The results are then analyzed and compared with the original image to demonstrate the effectiveness of these techniques in improving ultrasound image quality.</p>
    <div class="ip-figs">${fig("img", IMG_SRC, "Ultrasound image used as input", PDFIMG(2))}</div>
    <h5>Project Aim</h5>
    <p>The main aim of this project is to improve the quality of ultrasound images using Digital Image Processing techniques. The project focuses on reducing speckle noise, enhancing image contrast, and detecting important edges and boundaries to make image details clearer and easier to analyze.</p>
    <p>It also aims to demonstrate the effectiveness of different image processing techniques by comparing the original ultrasound image with the processed images and evaluating the improvements in image quality.</p>
    <h5>Methodology / Workflow</h5>
    <p>The methodology of this project consists of five main stages to process and improve the quality of an ultrasound image. Each stage applies a specific image processing technique to achieve better image quality and clearer details.</p>
    <p>The five stages are:</p>
    <ul class="ip-list">
      ${li("Original Image:", "Loading the original ultrasound image as the input for processing.", fig("stage", "orig", "Original Image"))}
      ${li("Noise Reduction:", "Applying filtering techniques to reduce speckle noise and unwanted disturbances in the image.", fig("stage", "noise", "Noise Reduction", GEN))}
      ${li("Image Enhancement:", "Improving image contrast and brightness to make important details more visible.", fig("stage", "enh", "Image Enhancement", GEN))}
      ${li("Edge Detection:", "Identifying edges and boundaries of different structures within the ultrasound image.", fig("stage", "edge", "Edge Detection", GEN))}
      ${li("Final Comparison:", "Comparing the original image with the processed images to evaluate the improvements in image quality.", fig("img", MATLAB_SRC, "MATLAB figure", PDFIMG(6)))}
    </ul>`],
  ["1 Original", () => `
    <h5>• Original Image</h5>
    <p>The original ultrasound image represents the input image before applying any processing techniques.</p>
    <p>It may contain speckle noise, low contrast, and unclear boundaries, which can affect the visibility of important structures.</p>
    <p>This image is used as a reference to evaluate the improvements achieved after image processing</p>
    <div class="ip-figs">${fig("img", IMG_SRC, "Original Image", PDFIMG(2))}</div>`],
  ["2 Noise", () => `
    <h5>• Noise Reduction</h5>
    <p><b>Technique: Median Filter</b></p>
    <p>In this stage, a Median Filter is applied to reduce unwanted noise in the ultrasound image.</p>
    <p>The Median Filter helps remove small noise variations while preserving important image structures and details.</p>
    <p>This process produces a smoother image and improves its visual quality</p>
    <div class="ip-figs">${fig("stage", "orig", "Before: original image")}${fig("stage", "noise", "After: noise reduction (current simulator result)", GEN)}</div>
    <p class="ip-try">Try it: choose <b>Median Filter</b> in the simulator and change the window size.</p>`],
  ["3 Enhancement", () => `
    <h5>• Image Enhancement</h5>
    <p><b>Technique: Adaptive Histogram Equalization (CLAHE)</b></p>
    <p>In this stage, Contrast Enhancement is applied using Adaptive Histogram Equalization (CLAHE).</p>
    <p>This technique improves the contrast of the ultrasound image by making important structures more visible.<br>It helps highlight details that may not be clearly visible in the original image.</p>
    <div class="ip-figs">${fig("stage", "noise", "Before: noise-reduced image", GEN)}${fig("stage", "enh", "After: CLAHE (current simulator result)", GEN)}</div>
    <p class="ip-try">Try it: choose <b>CLAHE</b> and adjust the tile grid and clip limit.</p>`],
  ["4 Edges", () => `
    <h5>• Edge Detection</h5>
    <ul class="ip-list">
      ${li("Purpose and clinical application:", "Edge detection converts an image into a boundary map showing where one structure ends and another begins (such as a vessel wall, cyst, lesion, or organ) because any subsequent measurement—like thickness, diameter, or volume—relies on a true boundary, such as measuring carotid intima-media thickness as an indicator of atherosclerosis and cardiovascular risk.")}
      ${li("The speckle noise challenge:", "Ultrasound images are not ordinary images; speckle arises from interference among echoes from small random scatterers and is multiplicative rather than additive noise, which weakens contrast and makes edge detection and segmentation difficult.")}
      ${li("Effect of speckle on raw detectors:", "In fully developed speckle, the ratio of mean amplitude to standard deviation is theoretically constant at roughly 1.91, meaning fluctuation is large relative to the signal itself, so applying an edge detector directly to a raw image is insufficient and produces false edges.", fig("ref", "sobelRaw", "Sobel applied directly to the raw image", GEN))}
      <li><p><b>Classical operators:</b></p><ul class="ip-list">
        ${li("Roberts:", "Uses a first derivative with a 2×2 kernel; it is simple and fast, yet sensitive to noise, and is used when speed matters more than accuracy.", fig("ref", "roberts", "Roberts", GEN))}
        ${li("Prewitt and Sobel:", "Use first derivatives with a 3×3 kernel; both share the drawback of picking up noise as edges because both edges and noise are high frequencies, with Prewitt computationally simpler and slightly noisier than Sobel.", fig("ref", "prewitt", "Prewitt", GEN) + fig("ref", "sobel", "Sobel", GEN))}
        ${li("LoG:", "Uses a second derivative after Gaussian smoothing to reduce noise sensitivity, but loses edge orientation accuracy at corners and curves.", fig("ref", "log", "LoG", GEN))}
        ${li("Canny:", "The most practically used detector; it starts with smoothing, computes the gradient, keeps only local maxima (non-maximum suppression) to thin the edge, and applies two thresholds (hysteresis) so weak edges are kept only when connected to strong edges.", fig("ref", "canny", "Canny (after median + CLAHE)", GEN) + fig("ref", "cannyRaw", "Canny on the raw image", GEN))}
        ${li("Canny criteria and tests:", "Canny was designed for low error, accurate edge localization, and single response per edge; in a test on an ultrasound image in Nixon &amp; Aguado, Sobel and Prewitt remained noisy while Canny and Spacek gave good results.")}
      </ul></li>
      <li><p><b>Solutions tailored for speckle:</b></p><ul class="ip-list">
        ${li("Perona-Malik (1990):", "Anisotropic diffusion smooths homogeneous regions and stops at edges, but because it is designed for additive noise it can amplify noise rather than remove it on speckle.")}
        ${li("SRAD (Yu &amp; Acton, 2002):", "A version adapted for ultrasound speckle that uses the coefficient of variation as an edge indicator rather than gradient alone, outperforming traditional speckle filters and conventional diffusion in preserving the mean, reducing contrast loss, and localizing edges on carotid images, though high strength can blur details.", fig("ref", "srad", "SRAD, 20 iterations", GEN) + fig("ref", "sobelSrad", "Sobel after SRAD", GEN))}
        ${li("Phase-based edge detection:", "An alternative relying on local phase rather than intensity to overcome limitations of intensity-based detectors.")}
        ${li("Coupling:", "Smoothing and edge detection are tightly linked, as confirmed by Finn's (2010) thesis on diffusion filters.")}
      </ul></li>
      ${li("Real-world example (Rafati et al., 2014):", "In a 2014 study published in the Iranian Red Crescent Medical Journal on the carotid and brachial arteries of 10 men using a Siemens Sonoline Antares system and a 5–13 MHz linear probe, researchers extracted 90 frames (about three cardiac cycles), applied SRAD, and compared five detectors (Sobel, Prewitt, Roberts, LoG, Canny) using MSE and PSNR.")}
      ${li("Takeaways and limitations of Rafati:", "The authors concluded that Canny with SRAD is best for reducing speckle and preserving detail, while noting that SRAD takes a long time and probe and artery movement affected the images. In the paper's tables: Canny clearly leads in the brachial artery, whereas in the carotid Sobel is equal or numerically better in MSE (in 9 of 10 subjects) and PSNR (in 7 of 10); moreover, MSE appears to be between consecutive frames (measuring frame-to-frame consistency more than accuracy against a known true edge), and the sample is only 10 subjects.")}
    </ul>
    <p class="ip-try">Try it: pick Sobel, Prewitt, Roberts, LoG or Canny in the simulator; tick <i>Apply to the raw image</i> to see the false edges caused by speckle.</p>`],
  ["5 Comparison", () => `
    <h5>Second: Final Comparison</h5>
    <div class="ip-figs">${fig("stage", "orig", "Original Image")}${fig("stage", "noise", "Noise Reduction", GEN)}${fig("stage", "enh", "Image Enhancement", GEN)}${fig("stage", "edge", "Edge Detection", GEN)}</div>
    <div class="ip-figs">${fig("img", MATLAB_SRC, "Original MATLAB output (Figure 1: Original Image, Noise Reduction, Image Enhancement, Edge Detection)", PDFIMG(6))}</div>
    <ul class="ip-list">
      ${li("Processing pipeline:", "Comparison tracks the progression from Original to Noise Reduction, Enhancement, and Edges.")}
      ${li("Limits of visual comparison:", "Visual inspection is subjective, and in real patient images the true edge location is unknown, so we cannot tell whether a filter shifted or removed an edge.")}
      ${li("Phantom simulation test:", "An additional test was run on a simulation (20 test images not used in tuning; tolerance = 3 pixels) of a phantom containing a cyst, a hyperechoic lesion, and a two-wall vessel resembling IMT measurement with known ground-truth boundaries, explicitly stated as simulated rather than patient images.")}
      ${li("Evaluation metrics:", "No single metric suffices; full-reference metrics like MSE, PSNR, SSIM, and LPIPS are unavailable in real ultrasound and are used on simulations with ground truth, while no-reference metrics like speckle SNR, CNR, region contrast, and blind metrics (such as SMPI) measure smoothing and contrast without confirming edge location, so Edge F1 (with known boundaries) was used in our test, while the strongest standard in the literature combines texture analysis, quality metrics, and physician evaluation as in Loizou's study of 440 carotid images and 10 filters.")}
      <li><p><b>Simulation results (mean across 20 test images):</b></p><ul class="ip-list">
        ${li("Sobel on raw image:", "Edge F1 = 0.40 (Recall = 0.49, Precision = 0.34), meaning most detected edges are false.")}
        ${li("Sobel + SRAD (60 iter):", "Edge F1 jumps to 0.67 (Recall = 0.71, Precision = 0.63), outperforming raw Sobel across all 20 images.")}
        ${li("Canny on raw image:", "Edge F1 reaches 0.73 (Recall = 0.63, Precision = 0.86) because smoothing is built into its algorithm.")}
        ${li("Canny + SRAD (20 iter):", "Edge F1 rises slightly to 0.75 (Recall = 0.73, Precision = 0.77), a small gain that is better in 16 of 20 images.")}
        ${li("Increasing SRAD strength (to 100 iterations):", "Speckle SNR rose from 1.90 to 3.66 and CNR from 1.81 to 3.44, but Canny's Edge F1 dropped to 0.58; \"less noise\" does not always mean \"more accurate edges.\"")}
        ${li("Plausible explanation (not mechanically proven):", "Sobel lacks built-in smoothing so it gains substantially from SRAD, whereas Canny already starts with Gaussian smoothing so the gain is marginal, and excessive smoothing blurs boundaries.")}
      </ul></li>
    </ul>`],
  ["Conclusion", () => `
    <h5>Third: Conclusion</h5>
    <ul class="ip-list">
      ${li("Summary of workflow and findings:", "We started with a raw speckle-filled image, reduced noise, enhanced contrast, extracted edges, and compared them; in simulation, raw Sobel gave F1 = 0.40 (precision 0.34) and rose with SRAD to 0.67, while Canny alone gave 0.73 and rose to 0.75 with light SRAD, whereas heavy smoothing dropped Canny to 0.58 despite speckle SNR rising from 1.90 to 3.66.")}
      ${li("First message — coupling:", "Noise reduction and edge detection are tightly linked; Finn's thesis confirms a close relationship between edge detection and speckle removal, and the goal is often improving downstream segmentation and measurement.")}
      ${li("Second message — no single filter is always best:", "Selection depends on the organ and purpose; a breast ultrasound study compared 11 filters across five categories using quantitative metrics and experts, Loizou evaluated 10 filters on 440 carotid images with two experts, and another study evaluated 11 filters on cardiac images.")}
      ${li("Third message — edge preservation is decisive:", "Over-removing speckle can lose image structure and make evaluation difficult, and a 2005–2024 review identifies preserving structural information during denoising as a key challenge.")}
      ${li("Limits of what we know (strengthening the talk rather than weakening it):", "Real ultrasound has no clean reference image (unlike sometimes in CT), so PSNR and SSIM apply only to simulations; speckle is not purely noise and can carry tissue texture information; our simulation is simple without attenuation or acoustic shadowing and Rafati studied only 10 healthy subjects; and the strongest evaluation combines metrics, texture, and physician review as Loizou did.")}
      ${li("Medical device perspective:", "Speckle processing happens at two levels—inside the scanner (hardware, where modern systems combine hardware with temporal and spatial filtering to reduce noise) and post-acquisition (software); automation improves measurement repeatability (such as IMT), while portable devices and tele-ultrasound need more robust filtering.")}
    </ul>
    <div class="ip-figs">${fig("stage", "orig", "Original Image")}${fig("stage", "edge", "Edge Detection (current)", GEN)}</div>`]
];

/* ---------- sections (the menu): each one replaces the content of the same large window ---------- */
const intro = TABS[0][1]().split(/(?=<h5>)/);
const stripStageFigs = (h) => h.replace(/<div class="ip-figs">(?:<figure class="ip-fig"><canvas data-stage[^]*?<\/figure>)+<\/div>/, "");
const SEC = [
  { name: "Introduction", kind: "text", html: () => intro[0] + intro[1] },
  { name: "Project Aim", kind: "text", html: () => intro[2] },
  { name: "Methodology", kind: "text", html: () => intro[3] },
  { name: "Original Image", title: "Original Image", kind: "orig", html: TABS[1][1] },
  { name: "Live Lab", title: "Live Lab — apply operations one after another", kind: "live", html: liveText },
  { name: "Noise Reduction", title: "Noise Reduction — Median Filter", kind: "noise", html: () => stripStageFigs(TABS[2][1]()) },
  { name: "Image Enhancement", title: "Image Enhancement — CLAHE", kind: "enh", html: () => stripStageFigs(TABS[3][1]()) },
  { name: "Edge Detection", title: "Edge Detection", kind: "edge", html: TABS[4][1] },
  { name: "Final Comparison", title: "Final Comparison and Evaluation", kind: "final", html: () => stripStageFigs(TABS[5][1]()) },
  { name: "Conclusion", kind: "text", html: () => TABS[6][1]() },
  { name: "MATLAB Code", title: "MATLAB Code", kind: "code" }
];
const SIM_ALGS = { noise: ["median", "srad"], enh: ["clahe"], edge: ["roberts", "prewitt", "sobel", "log", "canny"] };

function simBlock(stage) {
  const opts = SIM_ALGS[stage], label = stage === "edge" ? "Edge detector" : "Technique";
  return `<div class="ip-sim">
    <div class="ip-bar"><label class="ip-sel"><span>${label}</span><select id="ipAlg"${opts.length < 2 ? " disabled" : ""}>${opts.map((o) => `<option value="${o}">${ALGS[o].label}</option>`).join("")}</select></label>
      <div class="ip-btns"><button type="button" class="ip-btn ip-primary" id="ipRun">▶ Run processing</button><button type="button" class="ip-btn" id="ipReset">↺ Reset</button></div></div>
    <p class="ip-note" id="ipNote"></p>
    <div class="ip-params" id="ipParams"></div>
    ${stage === "edge" ? '<label class="ip-chk" id="ipRawRow"><input type="checkbox" id="ipRaw"> Apply to the raw original image (skip noise reduction and enhancement)</label>' : ""}
    <label class="ip-chk"><input type="checkbox" id="ipAuto"${S.auto ? " checked" : ""}> Run automatically when a setting changes</label>
    <progress id="ipProg" max="1" value="0" hidden></progress>
    <p class="ip-hint" id="ipHint"></p>
    <div class="ip-viewbar"><div class="ip-seg" role="group" aria-label="Comparison view">
      <button type="button" data-v="wipe">Slide compare</button><button type="button" data-v="side">Side by side</button><button type="button" data-v="after">Result only</button></div>
      <button type="button" class="ip-btn" id="ipEnlarge">⤢ Enlarge</button></div>
    <div class="ip-cmp" id="ipCmp" data-view="${S.view}">
      <div class="ip-pane ip-pb"><canvas id="ipBefore" title="Click to enlarge"></canvas><span class="ip-tag" id="ipBeforeCap"></span></div>
      <div class="ip-pane ip-pa"><canvas id="ipAfter" title="Click to enlarge"></canvas><span class="ip-tag ip-tag-r" id="ipAfterCap"></span></div>
      <input type="range" min="0" max="100" value="50" id="ipWipe" aria-label="Compare before and after">
    </div>
    <div id="ipMetrics" class="ip-metrics"></div></div>`;
}
const origWork = () => `<figure class="ip-fig ip-big"><canvas data-stage="orig" data-zoom title="Click to enlarge"></canvas><figcaption>Grayscale image used by every processing step (as MATLAB rgb2gray) <em>— generated from the PDF image</em></figcaption></figure>
  <div id="ipOrigStats"></div>
  <div class="ip-btns"><label class="ip-file ip-btn">Load my own image<input type="file" id="ipFile" accept="image/*" hidden></label><button type="button" class="ip-btn" id="ipReset">↺ Reset</button></div>`;
const finalWork = () => `<h5 class="ip-h">Original · Noise Reduction · Enhancement · Edge Detection</h5>
  <div class="ip-grid4">${[["orig", "Original Image"], ["noise", "Noise Reduction"], ["enh", "Image Enhancement"], ["edge", "Edge Detection"]].map(([k, t]) => `<figure class="ip-fig"><canvas data-stage="${k}" data-zoom title="Click to enlarge"></canvas><figcaption><b>${t}</b><br><span data-cap="${k}"></span></figcaption></figure>`).join("")}</div>
  <div class="ip-btns"><button type="button" class="ip-btn" id="ipReset">↺ Reset to the MATLAB settings</button></div>
  <div id="ipFinal"></div>
  <h5 class="ip-h">Evaluation metrics named in the PDF</h5>
  <div class="ip-scroll"><table class="ip-tbl ip-gl"><thead><tr><th>Metric</th><th>Kind</th><th>In this lab</th><th>Reported in the PDF</th></tr></thead><tbody>${GLOSSARY.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>
  <h5 class="ip-h">Edge F1 reported in the PDF</h5>
  <p class="ip-muted ip-small">Phantom <b>simulation</b> (not patient images), mean of 20 test images, tolerance 3 px. Values copied from the PDF, not recomputed.</p>
  <div class="ip-rep">${REPORTED.map(([n, f, pr]) => `<div><span>${n}</span><i style="--w:${f * 100}%"></i><b>${f.toFixed(2)}</b>${pr ? `<small>${pr}</small>` : ""}</div>`).join("")}</div>`;
const codeWork = () => `<button type="button" class="ip-btn ip-primary" id="ipMatlabRun">▶ Run this pipeline on the image</button>
  <figure class="ip-fig ip-big"><canvas id="ipSub" title="Click to enlarge"></canvas><figcaption><b>Output of the code above, reproduced here</b> (subplot 2×2) <em>— generated here, not a PDF image</em></figcaption></figure>
  <figure class="ip-fig ip-big"><img src="${MATLAB_SRC}" alt="Original MATLAB output" data-zoom title="Click to enlarge"><figcaption>Original MATLAB output <em>image from the PDF (page 6)</em></figcaption></figure>`;
const codeText = () => `<p>The complete original MATLAB code, unchanged. The lab runs the same operations in the browser: read the image, convert to grayscale, median filtering (<code>medfilt2</code>), CLAHE (<code>adapthisteq</code>), Canny edge detection, and display of the four results as subplots.</p>
  <button type="button" id="ipCopy" class="ip-btn">Copy code</button><pre class="ip-pre"><code>${esc(MATLAB_CODE)}</code></pre>`;

function render(sec) {
  if (sec.kind === "text") return `<div class="ip-edu ip-wide">${sec.html()}</div>`;
  const title = `<h4 class="ip-title">${sec.title}</h4>`;
  if (sec.kind === "code") return `${title}<div class="ip-split"><div class="ip-edu">${codeText()}</div><div class="ip-work">${codeWork()}</div></div>`;
  const work = sec.kind === "live" ? liveWork() : sec.kind === "orig" ? origWork() : sec.kind === "final" ? finalWork() : simBlock(sec.kind);
  return `${title}<div class="ip-split"><div class="ip-edu">${sec.html()}</div><div class="ip-work">${work}</div></div>`;
}
function setSec(i) {
  tab = i; const sec = SEC[i];
  root.querySelectorAll(".ip-menu button").forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", k === i); });
  if (SIM_ALGS[sec.kind]) { last = { stage: sec.kind }; S.sel = sec.kind === "noise" ? S.noise : sec.kind === "enh" ? "clahe" : S.edge; }
  if (sec.kind === "live") last = null;
  $("#ipStage").innerHTML = render(sec);
  setBusy(busy);
  root.querySelectorAll(".ip-seg button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.view));
  if ($("#ipCmp")) updateWipe();
  refresh(); drawRefs();
  if (sec.kind === "live") { lparams(); ldraw(); }
  if (sec.kind === "edge" && (refsDirty || !REF.sobelSrad)) computeRefs();
  if (sec.kind === "code") runMatlab();
  const m = $(".ip-menu"); const on = m.querySelector(".on"); if (on && m.scrollWidth > m.clientWidth) on.scrollIntoView({ block: "nearest", inline: "nearest" });
}
async function runMatlab() {
  await nextFrame();
  const cv = $("#ipSub"); if (!cv || !S.orig) return;
  const w = S.w, h = S.h, I = S.orig, filtered = A.median(I, w, h, 3), enhanced = A.clahe(filtered, w, h, 8, 0.01), edges = A.canny(enhanced, w, h, 1.4, 70, 0.4).img;
  const items = [["Original Image", I], ["Noise Reduction", filtered], ["Image Enhancement", enhanced], ["Edge Detection", edges]];
  const tw = Math.round(w / 2), th = Math.round(h / 2), pad = 14, top = 26;
  cv.width = 2 * tw + 3 * pad; cv.height = 2 * (th + top) + 2 * pad;
  const g = cv.getContext("2d"); g.fillStyle = "#222"; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = "#e8e8e8"; g.font = "bold 14px sans-serif"; g.textAlign = "center";
  items.forEach(([t, im], k) => { const x = pad + (k % 2) * (tw + pad), y = pad + ((k / 2) | 0) * (th + top + pad); g.fillText(t, x + tw / 2, y + 16); g.drawImage(toCanvas(im, w, h), x, y + top, tw, th); });
}

function openModal(items) {
  closeModal();
  modal = document.createElement("div"); modal.className = "ip-modal"; modal.setAttribute("role", "dialog"); modal.setAttribute("aria-label", "Enlarged image");
  modal.innerHTML = `<button type="button" class="ip-x" aria-label="Close">✕</button><div class="ip-mgrid"></div>`;
  const g = modal.querySelector(".ip-mgrid");
  items.forEach(({ title, cv, src }) => {
    const f = document.createElement("figure"), cap = document.createElement("figcaption"); cap.textContent = title;
    if (cv) { const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; c.getContext("2d").drawImage(cv, 0, 0); f.appendChild(c); }
    else { const i = document.createElement("img"); i.src = src; i.alt = title; f.appendChild(i); }
    f.appendChild(cap); g.appendChild(f);
  });
  modal.onclick = (e) => { if (e.target === modal || e.target.classList.contains("ip-x")) closeModal(); };
  document.body.appendChild(modal);
  escFn = (e) => { if (e.key === "Escape") closeModal(); };
  document.addEventListener("keydown", escFn);
  modal.querySelector(".ip-x").focus();
}
function closeModal() { if (modal) { modal.remove(); modal = null; } if (escFn) { document.removeEventListener("keydown", escFn); escFn = null; } }
function zoomFrom(el) {
  const cap = (el.getAttribute("aria-label") || el.alt || el.parentElement.querySelector("figcaption")?.firstChild?.textContent || "").trim();
  if (el.tagName === "IMG") return openModal([{ title: cap, src: el.getAttribute("src") }]);
  if (el.dataset.stage) { const r = el.dataset.stage === "orig" ? S.origRes : R[el.dataset.stage]; if (r) openModal([{ title: cap || r.label, cv: r.cv }]); }
  else if (el.dataset.ref) { const r = REF[el.dataset.ref]; if (r) openModal([{ title: cap, cv: r.cv }]); }
}

async function loadImage(src, custom) {
  const im = new Image();
  await new Promise((res, rej) => { im.onload = res; im.onerror = () => rej(new Error("image")); im.src = src; });
  let w = im.naturalWidth, h = im.naturalHeight; const k = Math.min(1, 735 / w, 560 / h);
  w = Math.round(w * k); h = Math.round(h * k);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true }); ctx.drawImage(im, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  S.w = w; S.h = h; S.orig = A.toGray(d.data, w, h); S.origCv = toCanvas(S.orig, w, h); S.origRes = { img: S.orig, cv: S.origCv, label: "Original image" }; S.custom = !!custom;
  Object.keys(REF).forEach((k2) => delete REF[k2]); refsDirty = true;
}
async function startup() {
  setBusy(true);
  const pend = window.cmImageForIP; window.cmImageForIP = null;      /* image handed over by Corrective Maintenance */
  try { await loadImage(pend || IMG_SRC, !!pend); }
  catch (e) { $("#ipStage").insertAdjacentHTML("afterbegin", `<p class="ip-err">Could not load ${IMG_SRC}. Run the project through a local server (Live Server or: python -m http.server).</p>`); setBusy(false); return; }
  if (!root) return;
  await resetAll(true);
}
async function resetAll(initial) {
  token++; L.tk++; L.steps = []; L.busy = false; L.P = Ldefaults(); S.noise = "median"; S.edge = "canny"; S.raw = false; S.P = defaults();
  if (!initial && S.custom) await loadImage(IMG_SRC, false);
  setBusy(true); await nextFrame();
  await computeFrom("noise", token);
  setBusy(false); setProgress(null);
  setSec(tab);
}
function setView(v) {
  S.view = v; const c = $("#ipCmp"); if (c) c.dataset.view = v;
  root.querySelectorAll(".ip-seg button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
}
function updateWipe() { const c = $("#ipCmp"), w = $("#ipWipe"); if (c && w) c.style.setProperty("--p", w.value + "%"); }

export function mount(viewer) {
  unmount();
  viewerEl = viewer; viewer.classList.add("has-ip");
  root = document.createElement("div"); root.className = "ip";
  root.innerHTML = `<header class="ip-head"><h3>Ultrasound Image Processing</h3><span>Choose a topic: its explanation, controls and result appear in this window</span></header><nav class="ip-menu" role="tablist" aria-label="Image Processing menu"></nav><div class="ip-stage" id="ipStage"></div>`;
  viewer.appendChild(root);
  const menu = $(".ip-menu");
  SEC.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.textContent = s.name; b.onclick = () => setSec(i); menu.appendChild(b); });
  root.addEventListener("click", (e) => {
    const t = e.target, id = t.id;
    if (t.closest("[data-zoom]")) return zoomFrom(t.closest("[data-zoom]"));
    if (SEC[tab].kind === "live") {
      const ob = t.closest("[data-op]"); if (ob) return lselect(ob.dataset.op);
      if (id === "ipUndo") { L.tk++; L.busy = false; setProgress(null); L.steps.pop(); lbusy(); return ldraw(); }
      if (id === "ipLReset") { L.tk++; L.busy = false; L.steps = []; L.P = Ldefaults(); setProgress(null); lparams(); lbusy(); return ldraw(); }
      if (id === "ipEnlarge") return openModal([{ title: "Before: original image", cv: lbase().cv }, { title: "After: " + (L.steps.length ? L.steps.map((s) => s.label).join(" → ") : "original image"), cv: lcur().cv }]);
      if (id === "ipBefore" || id === "ipAfter") { const o = id === "ipAfter" ? lcur() : lbase(); return openModal([{ title: (id === "ipAfter" ? "After" : "Before"), cv: o.cv }]); }
    }
    if (id === "ipRun") { const h = $("#ipHint"); if (h) h.textContent = ""; return run(S.sel); }
    if (id === "ipReset") return resetAll(false);
    if (id === "ipEnlarge" && last) { const i = inputOf(last.stage), o = outputOf(last.stage); return openModal([{ title: "Before: " + (i.label || "Original image"), cv: i.cv }, { title: "After: " + o.label, cv: o.cv }]); }
    if ((id === "ipBefore" || id === "ipAfter") && last) { const o = id === "ipAfter" ? outputOf(last.stage) : inputOf(last.stage); return openModal([{ title: (id === "ipAfter" ? "After: " : "Before: ") + (o.label || "Original image"), cv: o.cv }]); }
    if (id === "ipSub") return openModal([{ title: "MATLAB pipeline output (reproduced here)", cv: t }]);
    if (t.dataset.v) return setView(t.dataset.v);
    if (id === "ipMatlabRun") return runMatlab();
    if (id === "ipCopy") { navigator.clipboard.writeText(MATLAB_CODE).then(() => { t.textContent = "Copied"; }, () => { t.textContent = "Select the code and copy"; }); setTimeout(() => { t.textContent = "Copy code"; }, 1800); }
  });
  root.addEventListener("input", (e) => { if (e.target.id === "ipWipe") updateWipe(); });
  root.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.id === "ipAlg") { S.sel = t.value; drawParams(); if (S.auto && !ALGS[S.sel].slow) run(S.sel); else markDirty(); }
    else if (t.id === "ipAuto") S.auto = t.checked;
    else if (t.id === "ipRaw") { S.raw = t.checked; if (S.auto) run(S.sel); else markDirty(); }
    else if (t.id === "ipFile") {
      const f = t.files[0]; if (!f) return;
      const url = URL.createObjectURL(f);
      try { await loadImage(url, true); await resetAll(true); } catch (_) { $("#ipStage").insertAdjacentHTML("afterbegin", '<p class="ip-err">That file could not be read as an image.</p>'); } finally { URL.revokeObjectURL(url); }
    }
  });
  setSec(0);
  startup();
}

export function unmount() {
  token++; L.tk++; L.steps = []; L.busy = false; closeModal();
  if (root) { root.remove(); root = null; }
  if (viewerEl) { viewerEl.classList.remove("has-ip"); viewerEl = null; }
  last = null; R.noise = R.enh = R.edge = null; Object.keys(REF).forEach((k) => delete REF[k]); refsDirty = true; refsRunning = false;
  S.orig = null; S.origRes = null; S.origCv = null; finalShown = -1;
}
