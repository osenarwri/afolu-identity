// LINE — the afolu-introduction symbol (radial or straightened line-marks), with
// two variants: Wheels (a donut of marks around an empty hole) and Bars (the same
// marks straightened, emissions up / removals down from a zero line).
// Each side is split into pools, coloured equally along its side of the scale
// (source ramp for emissions, sink ramp for removals).
//   • Pool variability changes how the lines are shared between pools (pool sizes).
//   • Radius variability changes the mark length across wheels (uniform within a
//     wheel; the inner hole stays fixed).
import { rampColor, cellSeeded, clamp, sweepProgress } from "../render/draw-utils.js";

// how much of a cell's reveal window is spent spreading its own marks out
const MARK_SPREAD = 0.75;

const DEG = Math.PI / 180;

export default {
  id: "line",
  label: "Line",
  variants: [
    { id: "wheel", label: "Wheels" },
    { id: "bar", label: "Bars" },
  ],
  defaults: {
    emisPools: 4,
    remPools: 3,
    emisLines: 60,
    remLines: 40,
    poolVar: 0.3,
    radiusVar: 0.3,
    innerFrac: 0.55,
    outerFrac: 0.92,
    markGap: 0.42,
    barThick: 0.55,
    barLen: 0.62,
    spin: false,
  },
  controls: [
    { key: "emisPools", label: "Emission pools", type: "int", min: 1, max: 12, step: 1 },
    { key: "remPools", label: "Removal pools", type: "int", min: 1, max: 12, step: 1 },
    { key: "emisLines", label: "Emission lines", type: "int", min: 1, max: 400, step: 1 },
    { key: "remLines", label: "Removal lines", type: "int", min: 1, max: 400, step: 1 },
    { key: "poolVar", label: "Pool variability", type: "range", min: 0, max: 1, step: 0.01 },
    { key: "radiusVar", label: "Radius variability", type: "range", min: 0, max: 1, step: 0.01, variants: ["wheel"] },
    { key: "innerFrac", label: "Hole size", type: "range", min: 0.1, max: 0.8, step: 0.01, variants: ["wheel"] },
    { key: "outerFrac", label: "Outer radius", type: "range", min: 0.4, max: 1, step: 0.01, variants: ["wheel"] },
    { key: "markGap", label: "Mark weight", type: "range", min: 0.1, max: 0.9, step: 0.01, variants: ["wheel"] },
    { key: "barThick", label: "Bar weight", type: "range", min: 0.2, max: 0.95, step: 0.01, variants: ["bar"] },
    { key: "barLen", label: "Bar length", type: "range", min: 0.2, max: 0.98, step: 0.01, variants: ["bar"] },
    { key: "spin", label: "Animate · spin", type: "toggle", variants: ["wheel"] },
  ],
  draw(ctx, env) {
    if (env.variant === "bar") drawBar(ctx, env);
    else drawWheel(ctx, env);
  },
};

function poolColor(palette, dir, poolIdx, nPools) {
  if (nPools <= 1) return dir === "emission" ? palette.source : palette.sink;
  return rampColor(dir === "emission" ? palette.sourceRamp : palette.sinkRamp, poolIdx / (nPools - 1));
}

// map each line index to a pool, with pool sizes varied by poolVar (seeded)
function poolMap(total, nPools, poolVar, rnd) {
  const map = new Array(total);
  if (nPools <= 1) return map.fill(0);
  const weights = [];
  let sum = 0;
  for (let i = 0; i < nPools; i++) {
    const wgt = Math.max(0.08, 1 + poolVar * (rnd() * 2 - 1));
    weights.push(wgt);
    sum += wgt;
  }
  const counts = weights.map((wgt) => Math.max(1, Math.round((wgt / sum) * total)));
  let diff = total - counts.reduce((a, b) => a + b, 0);
  for (let g = 0; diff !== 0 && g < 10000; g++) {
    const j = g % nPools;
    if (diff > 0) { counts[j]++; diff--; }
    else if (counts[j] > 1) { counts[j]--; diff++; }
  }
  let li = 0;
  for (let pi = 0; pi < nPools; pi++) for (let k = 0; k < counts[pi] && li < total; k++) map[li++] = pi;
  while (li < total) map[li++] = nPools - 1;
  return map;
}

function drawWheel(ctx, { x, y, w, h, palette, params: p, t, index = 0, seed = 1,
                         reveal = 1, animOn = false }) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const baseR = Math.min(w, h) / 2;
  const outerBase = baseR * p.outerFrac;
  const innerR = outerBase * p.innerFrac; // fixed across equal cells
  const rFactor = 1 + p.radiusVar * (cellSeeded(seed, index, 3)() * 2 - 1);
  const outerR = Math.max(innerR + 2, outerBase * clamp(rFactor, 0.15, 1.6)); // uniform within wheel
  const midR = (innerR + outerR) / 2;

  const ne = Math.round(p.emisLines);
  const nr = Math.round(p.remLines);
  const eP = Math.round(p.emisPools);
  const rP = Math.round(p.remPools);
  const emisMap = poolMap(ne, eP, p.poolVar, cellSeeded(seed, index, 1));
  const remMap = poolMap(nr, rP, p.poolVar, cellSeeded(seed, index, 2));

  const N = ne + nr;
  const step = 360 / N;
  const leftAngle = 90 + (ne * step) / 2;
  const th = Math.max(0.6, midR * step * DEG * p.markGap);
  const spin = p.spin && !animOn ? t * 360 : 0;   // reveal and spin are mutually exclusive

  ctx.lineCap = "round";
  ctx.lineWidth = th;
  let e = 0;
  let r = 0;
  for (let i = 0; i < N; i++) {
    const emission = i < ne;
    let angle, f;
    if (emission) {
      angle = leftAngle - (e + 0.5) * step;
      ctx.strokeStyle = poolColor(palette, "emission", emisMap[e], eP);
      f = sweepProgress(reveal, e, ne, MARK_SPREAD);         // emissions sweep from the left
      e++;
    } else {
      angle = leftAngle + (r + 0.5) * step;
      ctx.strokeStyle = poolColor(palette, "removal", remMap[r], rP);
      f = sweepProgress(reveal, nr - 1 - r, nr, MARK_SPREAD); // removals sweep from the right
      r++;
    }
    if (f <= 0) continue;
    const rOut = innerR + (outerR - innerR) * f;             // grows outward from the hole
    angle += spin;
    const ca = Math.cos(angle * DEG);
    const sa = Math.sin(angle * DEG);
    ctx.beginPath();
    ctx.moveTo(cx + ca * innerR, cy - sa * innerR);
    ctx.lineTo(cx + ca * rOut, cy - sa * rOut);
    ctx.stroke();
  }
}

function drawBar(ctx, env) {
  const { palette, params: p, cdx = 0, cdy = 0, layout, index = 0, seed = 1, reveal = 1 } = env;
  let { x, y, w, h } = env;
  const horizontal = layout === "rows";
  if (layout === "grid") {
    const s = Math.min(w, h);
    x += (w - s) / 2;
    y += (h - s) / 2;
    w = s;
    h = s;
  }
  const cx = x + w / 2 + cdx;
  const cy = y + h / 2 + cdy;

  const ne = Math.round(p.emisLines);
  const nr = Math.round(p.remLines);
  const eP = Math.round(p.emisPools);
  const rP = Math.round(p.remPools);
  const emisMap = poolMap(ne, eP, p.poolVar, cellSeeded(seed, index, 1));
  const remMap = poolMap(nr, rP, p.poolVar, cellSeeded(seed, index, 2));

  const total = ne + nr;
  const crossDim = horizontal ? w : h;
  const lenDim = horizontal ? h : w;
  const qh = (crossDim * 0.92) / total;
  const len = Math.max(2, lenDim * p.barLen); // consistent length
  const th = Math.max(0.6, qh * p.barThick); // consistent width
  ctx.lineCap = "round";
  ctx.lineWidth = th;
  const zeroOff = ((ne - nr) * qh) / 2;

  // the stack builds outward from the zero line (i = 0 sits against it) and each
  // mark extends from its own centre
  const mark = (dir, i, map, nPools, count) => {
    const f = sweepProgress(reveal, i, count, MARK_SPREAD);
    if (f <= 0) return;
    const half = (len * f) / 2;
    const sign = dir === "emission" ? -1 : 1;
    const along = zeroOff + sign * (i + 0.5) * qh;
    ctx.strokeStyle = poolColor(palette, dir, map[i], nPools);
    ctx.beginPath();
    if (horizontal) {
      const px = cx + along;
      ctx.moveTo(px, cy - half);
      ctx.lineTo(px, cy + half);
    } else {
      const py = cy + along;
      ctx.moveTo(cx - half, py);
      ctx.lineTo(cx + half, py);
    }
    ctx.stroke();
  };
  for (let i = 0; i < ne; i++) mark("emission", i, emisMap, eP, ne);
  for (let i = 0; i < nr; i++) mark("removal", i, remMap, rP, nr);
}
