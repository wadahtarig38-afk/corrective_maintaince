/* Image Processing (group 18) - real image-processing algorithms, plain JS, no dependencies.
   Images are Float32Array, row-major, values 0..255 (gray), size w x h. Borders use edge replication. */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const tick = () => new Promise((r) => setTimeout(r, 0));

/* ---------- RGBA -> gray (same weights as MATLAB rgb2gray) ---------- */
export function toGray(rgba, w, h) {
  const g = new Float32Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = Math.round(0.2989 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]);
  return g;
}

/* ---------- Median filter (k x k), sliding 256-bin histogram ---------- */
export function median(src, w, h, k) {
  const r = k >> 1, out = new Float32Array(w * h), hist = new Int32Array(256), target = (k * k + 1) >> 1;
  const rows = new Int32Array(k);
  for (let y = 0; y < h; y++) {
    for (let d = 0; d < k; d++) rows[d] = clamp(y + d - r, 0, h - 1) * w;
    hist.fill(0);
    for (let d = 0; d < k; d++) for (let dx = -r; dx <= r; dx++) hist[src[rows[d] + clamp(dx, 0, w - 1)] | 0]++;
    for (let x = 0; x < w; x++) {
      if (x > 0) {
        const xr = clamp(x - 1 - r, 0, w - 1), xa = clamp(x + r, 0, w - 1);
        for (let d = 0; d < k; d++) { hist[src[rows[d] + xr] | 0]--; hist[src[rows[d] + xa] | 0]++; }
      }
      let c = 0, m = 0;
      for (; m < 255; m++) { c += hist[m]; if (c >= target) break; }
      out[y * w + x] = m;
    }
  }
  return out;
}

/* ---------- separable convolution ---------- */
function conv1(src, w, h, k, horizontal) {
  const r = k.length >> 1, out = new Float32Array(w * h);
  if (horizontal) {
    for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += k[i + r] * src[o + clamp(x + i, 0, w - 1)]; out[o + x] = s; } }
  } else {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += k[i + r] * src[clamp(y + i, 0, h - 1) * w + x]; out[y * w + x] = s; }
  }
  return out;
}
const sep = (src, w, h, kx, ky) => conv1(conv1(src, w, h, kx, true), w, h, ky, false);
function gaussKernel(sigma, deriv) {
  const r = Math.max(1, Math.ceil(3 * sigma)), k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { const g = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = deriv === 2 ? (i * i - sigma * sigma) / (sigma ** 4) * g : g; s += g; }
  if (deriv !== 2) for (let i = 0; i < k.length; i++) k[i] /= s; else for (let i = 0; i < k.length; i++) k[i] /= s;
  return k;
}
export const gaussian = (src, w, h, sigma) => { const k = gaussKernel(sigma, 0); return sep(src, w, h, k, k); };

/* ---------- CLAHE (tile-based, clip-limited, bilinear blending; clip is MATLAB-style normalised 0..1) ---------- */
export function clahe(src, w, h, tiles, clip) {
  const luts = [], out = new Float32Array(w * h);
  for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
    const x0 = Math.floor(tx * w / tiles), x1 = Math.floor((tx + 1) * w / tiles), y0 = Math.floor(ty * h / tiles), y1 = Math.floor((ty + 1) * h / tiles);
    const hist = new Float32Array(256), n = (x1 - x0) * (y1 - y0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[src[y * w + x] | 0]++;
    const lim = Math.max(1, clip * n);
    let excess = 0;
    for (let i = 0; i < 256; i++) if (hist[i] > lim) { excess += hist[i] - lim; hist[i] = lim; }
    const add = excess / 256;
    const lut = new Float32Array(256);
    let c = 0;
    for (let i = 0; i < 256; i++) { c += hist[i] + add; lut[i] = Math.round(255 * c / n); }
    luts.push(lut);
  }
  const tw = w / tiles, th = h / tiles;
  for (let y = 0; y < h; y++) {
    const fy = (y + 0.5) / th - 0.5, ty0 = Math.floor(fy), b = fy - ty0, ya = clamp(ty0, 0, tiles - 1), yb = clamp(ty0 + 1, 0, tiles - 1);
    for (let x = 0; x < w; x++) {
      const fx = (x + 0.5) / tw - 0.5, tx0 = Math.floor(fx), a = fx - tx0, xa = clamp(tx0, 0, tiles - 1), xb = clamp(tx0 + 1, 0, tiles - 1);
      const v = src[y * w + x] | 0;
      const top = luts[ya * tiles + xa][v] * (1 - a) + luts[ya * tiles + xb][v] * a;
      const bot = luts[yb * tiles + xa][v] * (1 - a) + luts[yb * tiles + xb][v] * a;
      out[y * w + x] = top * (1 - b) + bot * b;
    }
  }
  return out;
}

/* ---------- first-derivative gradients: Sobel / Prewitt / Roberts ---------- */
function gradients(src, w, h, type) {
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h), c = type === "sobel" ? 2 : 1;
  for (let y = 0; y < h; y++) {
    const ym = clamp(y - 1, 0, h - 1) * w, y0 = y * w, yp = clamp(y + 1, 0, h - 1) * w;
    for (let x = 0; x < w; x++) {
      const xm = clamp(x - 1, 0, w - 1), xp = clamp(x + 1, 0, w - 1), i = y0 + x;
      if (type === "roberts") {
        gx[i] = src[yp + xp] - src[y0 + x];
        gy[i] = src[y0 + xp] - src[yp + x];
      } else {
        gx[i] = (src[ym + xp] + c * src[y0 + xp] + src[yp + xp]) - (src[ym + xm] + c * src[y0 + xm] + src[yp + xm]);
        gy[i] = (src[yp + xm] + c * src[yp + x] + src[yp + xp]) - (src[ym + xm] + c * src[ym + x] + src[ym + xp]);
      }
    }
  }
  return [gx, gy];
}
/* threshold rule like MATLAB edge(): thresh = sqrt(scale * mean(gx^2+gy^2)); sens multiplies it */
export function gradientEdge(src, w, h, type, sens, thin) {
  const [gx, gy] = gradients(src, w, h, type), n = w * h, mag = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) { const m2 = gx[i] * gx[i] + gy[i] * gy[i]; mag[i] = Math.sqrt(m2); sum += m2; }
  const scale = type === "roberts" ? 6 : 4, thr = Math.sqrt(scale * sum / n) * sens;
  const out = new Float32Array(n);
  let cnt = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, m = mag[i];
    if (m <= thr) continue;
    if (thin) {
      const horiz = Math.abs(gx[i]) >= Math.abs(gy[i]);
      const a = horiz ? mag[i - 1] : mag[i - w], b = horiz ? mag[i + 1] : mag[i + w];
      if (!(m > a && m >= b)) continue;
    }
    out[i] = 255; cnt++;
  }
  return { img: out, count: cnt, thr };
}

/* ---------- Laplacian of Gaussian + zero crossings ---------- */
export function logEdge(src, w, h, sigma, sens) {
  const g = gaussKernel(sigma, 0), g2 = gaussKernel(sigma, 2);
  const a = sep(src, w, h, g2, g), b = sep(src, w, h, g, g2), n = w * h, L = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) { L[i] = a[i] + b[i]; s += Math.abs(L[i]); }
  const thr = 0.75 * s / n * sens, out = new Float32Array(n);
  let cnt = 0;
  const pairs = [[1, 0], [0, 1], [1, 1], [-1, 1]];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = L[i];
    for (const [dx, dy] of pairs) {
      const j = i + dy * w + dx, u = L[j];
      if (v * u < 0 && Math.abs(v - u) > thr) {
        const t = Math.abs(v) < Math.abs(u) ? i : j;
        if (!out[t]) { out[t] = 255; cnt++; }
      }
    }
  }
  return { img: out, count: cnt, thr };
}

/* ---------- Canny: Gaussian smoothing, gradient, non-maximum suppression, hysteresis ---------- */
export function canny(src, w, h, sigma, highPct, lowRatio) {
  const g = gaussian(src, w, h, sigma), n = w * h, mag = new Float32Array(n), dir = new Uint8Array(n);
  let max = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, dx = (g[i + 1] - g[i - 1]) / 2, dy = (g[i + w] - g[i - w]) / 2, m = Math.hypot(dx, dy);
    mag[i] = m; if (m > max) max = m;
    let a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < 0) a += 180;
    dir[i] = a < 22.5 || a >= 157.5 ? 0 : a < 67.5 ? 1 : a < 112.5 ? 2 : 3;
  }
  if (max === 0) return { img: new Float32Array(n), count: 0, high: 0, low: 0 };
  const hist = new Int32Array(256);
  for (let i = 0; i < n; i++) hist[Math.min(255, (mag[i] / max * 256) | 0)]++;
  let c = 0, bin = 0; const goal = highPct / 100 * n;
  for (; bin < 255; bin++) { c += hist[bin]; if (c >= goal) break; }
  const high = (bin + 1) / 256 * max, low = lowRatio * high;
  const off = [1, 1 + w, w, w - 1];                 /* neighbour offset along the gradient direction */
  const nms = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, m = mag[i], o = off[dir[i]];
    if (m > mag[i - o] && m >= mag[i + o]) nms[i] = m;
  }
  const out = new Float32Array(n), stack = [];
  for (let i = 0; i < n; i++) if (nms[i] >= high) { out[i] = 255; stack.push(i); }
  let cnt = stack.length;
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = yy * w + xx;
      if (!out[j] && nms[j] >= low && nms[j] > 0) { out[j] = 255; cnt++; stack.push(j); }
    }
  }
  return { img: out, count: cnt, high: high, low: low };
}

/* ---------- SRAD (Yu & Acton 2002): speckle-reducing anisotropic diffusion.
   q0 is estimated adaptively each iteration as the median of the local instantaneous coefficient of variation
   (the original method takes it from a homogeneous ROI). Async: yields to the browser so the page stays responsive. ---------- */
export async function srad(src, w, h, iters, lambda, onProgress, isCancelled) {
  const n = w * h;
  let I = Float32Array.from(src), c = new Float32Array(n);
  const dN = new Float32Array(n), dS = new Float32Array(n), dW = new Float32Array(n), dE = new Float32Array(n), q2 = new Float32Array(n);
  const sample = new Float32Array(Math.ceil(n / 7));
  for (let it = 0; it < iters; it++) {
    for (let y = 0; y < h; y++) {
      const yn = Math.max(y - 1, 0) * w, ys = Math.min(y + 1, h - 1) * w, y0 = y * w;
      for (let x = 0; x < w; x++) {
        const i = y0 + x, xw = Math.max(x - 1, 0), xe = Math.min(x + 1, w - 1), v = I[i], vv = Math.max(v, 1);
        const n_ = I[yn + x] - v, s_ = I[ys + x] - v, w_ = I[y0 + xw] - v, e_ = I[y0 + xe] - v;
        dN[i] = n_; dS[i] = s_; dW[i] = w_; dE[i] = e_;
        const G2 = (n_ * n_ + s_ * s_ + w_ * w_ + e_ * e_) / (vv * vv), L = (n_ + s_ + w_ + e_) / vv;
        const num = 0.5 * G2 - L * L / 16, den = (1 + 0.25 * L) ** 2;
        q2[i] = Math.max(num / den, 0);
      }
    }
    for (let i = 0, j = 0; i < n; i += 7, j++) sample[j] = q2[i];
    const sorted = sample.slice().sort(), q0 = Math.max(sorted[sorted.length >> 1], 1e-6);
    for (let i = 0; i < n; i++) { const cc = 1 / (1 + (q2[i] - q0) / (q0 * (1 + q0))); c[i] = cc < 0 ? 0 : cc > 1 ? 1 : cc; }
    for (let y = 0; y < h; y++) {
      const ys = Math.min(y + 1, h - 1) * w, y0 = y * w;
      for (let x = 0; x < w; x++) {
        const i = y0 + x, xe = Math.min(x + 1, w - 1);
        const D = c[ys + x] * dS[i] + c[i] * dN[i] + c[y0 + xe] * dE[i] + c[i] * dW[i];
        I[i] = clamp(I[i] + 0.25 * lambda * D, 0, 255);
      }
    }
    if (onProgress) onProgress((it + 1) / iters);
    if (it % 2 === 1) { await tick(); if (isCancelled && isCancelled()) return null; }
  }
  return I;
}

/* ---------- metrics ---------- */
export function stats(img, w, h) {
  const n = w * h, hist = new Float64Array(256);
  let s = 0, s2 = 0;
  for (let i = 0; i < n; i++) { const v = img[i]; s += v; s2 += v * v; hist[clamp(Math.round(v), 0, 255)]++; }
  const mean = s / n, std = Math.sqrt(Math.max(s2 / n - mean * mean, 0));
  let ent = 0;
  for (let i = 0; i < 256; i++) if (hist[i]) { const p = hist[i] / n; ent -= p * Math.log2(p); }
  let lap = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; lap += Math.abs(4 * img[i] - img[i - 1] - img[i + 1] - img[i - w] - img[i + w]); }
  return { mean, std, snr: std ? mean / std : 0, entropy: ent, noise: lap / ((w - 2) * (h - 2)) };
}
export function mse(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return s / a.length; }
export const psnr = (m) => (m === 0 ? Infinity : 10 * Math.log10(255 * 255 / m));

/* Mean SSIM (uniform win x win window, stride 1, integral images). Used only between pipeline stages of the same image. */
export function ssim(a, b, w, h, win = 7) {
  const W = w + 1, mk = () => new Float64Array(W * (h + 1));
  const sa = mk(), sb = mk(), saa = mk(), sbb = mk(), sab = mk();
  for (let y = 0; y < h; y++) {
    let ra = 0, rb = 0, raa = 0, rbb = 0, rab = 0;
    for (let x = 0; x < w; x++) {
      const v = a[y * w + x], u = b[y * w + x], i = (y + 1) * W + x + 1;
      ra += v; rb += u; raa += v * v; rbb += u * u; rab += v * u;
      sa[i] = sa[i - W] + ra; sb[i] = sb[i - W] + rb; saa[i] = saa[i - W] + raa; sbb[i] = sbb[i - W] + rbb; sab[i] = sab[i - W] + rab;
    }
  }
  const C1 = (0.01 * 255) ** 2, C2 = (0.03 * 255) ** 2, N = win * win;
  let tot = 0, cnt = 0;
  const box = (S, x, y) => S[(y + win) * W + x + win] - S[y * W + x + win] - S[(y + win) * W + x] + S[y * W + x];
  for (let y = 0; y <= h - win; y++) for (let x = 0; x <= w - win; x++) {
    const ma = box(sa, x, y) / N, mb = box(sb, x, y) / N, va = box(saa, x, y) / N - ma * ma, vb = box(sbb, x, y) / N - mb * mb, cov = box(sab, x, y) / N - ma * mb;
    tot += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2)); cnt++;
  }
  return tot / cnt;
}

/* ---------- basic point / spatial operations used by the Live Lab ---------- */
export function unsharp(src, w, h, amount, sigma) {
  const b = gaussian(src, w, h, sigma), o = new Float32Array(src.length);
  for (let i = 0; i < o.length; i++) o[i] = clamp(src[i] + amount * (src[i] - b[i]), 0, 255);
  return o;
}
export function contrastStretch(src, factor) {
  let m = 0; for (let i = 0; i < src.length; i++) m += src[i]; m /= src.length;
  const o = new Float32Array(src.length);
  for (let i = 0; i < o.length; i++) o[i] = clamp(m + (src[i] - m) * factor, 0, 255);
  return o;
}
export function brightness(src, d) { const o = new Float32Array(src.length); for (let i = 0; i < o.length; i++) o[i] = clamp(src[i] + d, 0, 255); return o; }
export function histEq(src) {
  const n = src.length, hist = new Int32Array(256), o = new Float32Array(n);
  for (let i = 0; i < n; i++) hist[clamp(Math.round(src[i]), 0, 255)]++;
  const cdf = new Float32Array(256); let s = 0, min = 0;
  for (let v = 0; v < 256; v++) { s += hist[v]; cdf[v] = s; if (!min && s) min = s; }
  const den = Math.max(1, n - min);
  for (let i = 0; i < n; i++) o[i] = Math.round((cdf[clamp(Math.round(src[i]), 0, 255)] - min) / den * 255);
  return o;
}
