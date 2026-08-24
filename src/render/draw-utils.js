// Shared drawing helpers: seeded RNG, smooth noise, colour ramps, isometric boxes.
// Everything is written in "design coordinates" (the target export size in px) so a
// pattern scales identically in the small preview and a huge print export.

// ---- deterministic randomness -------------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth, seamless 1-D loop noise built from a few harmonics. `phase` in turns.
export function loopNoise(phase, seed = 1, octaves = 3) {
  let v = 0;
  let amp = 1;
  let sum = 0;
  const rnd = mulberry32(seed);
  for (let o = 1; o <= octaves; o++) {
    const off = rnd() * Math.PI * 2;
    v += amp * Math.sin(phase * Math.PI * 2 * o + off);
    sum += amp;
    amp *= 0.55;
  }
  return v / sum; // -1..1
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// CSS-equivalent cubic-bezier easing (Newton solve on x, then evaluate y).
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const fx = (t) => ((ax * t + bx) * t + cx) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  const fy = (t) => ((ay * t + by) * t + cy) * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      const e = fx(t) - x;
      if (Math.abs(e) < 1e-7) break;
      t -= e / d;
    }
    return fy(clamp(t, 0, 1));
  };
}
// the reveal easing afolu-explorer uses on its totems
export const EASE_REVEAL = cubicBezier(0.22, 1, 0.36, 1);

// Progress of one item inside a staggered sweep. `spread` is the fraction of the
// window given over to spreading start times; each item grows over what's left.
export function sweepProgress(p, k, count, spread) {
  if (p >= 1) return 1;
  if (p <= 0) return 0;
  const per = Math.max(0.05, 1 - spread);
  const start = count > 1 ? spread * (k / (count - 1)) : 0;
  return EASE_REVEAL(clamp((p - start) / per, 0, 1));
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const TAU = Math.PI * 2;

// ---- colour -------------------------------------------------------------------
export function hexToRgb(h) {
  h = h.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbCss(rgb, a = 1) {
  const [r, g, b] = rgb;
  return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}

const mixRgb = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

// Sample a multi-stop hex ramp at t∈[0,1], returns an [r,g,b].
export function rampRgb(stops, t) {
  t = clamp(t, 0, 1);
  const n = stops.length - 1;
  const x = t * n;
  const i = Math.min(n - 1, Math.floor(x));
  return mixRgb(hexToRgb(stops[i]), hexToRgb(stops[i + 1]), x - i);
}

export function rampColor(stops, t, a = 1) {
  return rgbCss(rampRgb(stops, t), a);
}

export function shade(hex, amt) {
  // amt<0 darken, amt>0 lighten toward white
  const rgb = hexToRgb(hex);
  const target = amt < 0 ? [0, 0, 0] : [255, 255, 255];
  return rgbCss(mixRgb(rgb, target, Math.abs(amt)));
}

// ---- geometry -----------------------------------------------------------------
export function regularPath(ctx, cx, cy, r, sides, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * TAU;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// Isometric box. Anchor (cx,cy) is the screen point of ground origin; the box spans
// z0..z1 (screen px, up is negative) over a square footprint of half-size `e`.
// kx/ky are the horizontal/vertical iso scales (ky≈kx/2 gives the 2:1 look).
export function isoBoxFaces(cx, cy, e, z0, z1, kx, ky) {
  const S = (x, y, z) => [cx + (x - y) * kx, cy + (x + y) * ky - z];
  const A1 = S(e, -e, z1), B1 = S(e, e, z1), C1 = S(-e, e, z1), D1 = S(-e, -e, z1);
  const A0 = S(e, -e, z0), B0 = S(e, e, z0), C0 = S(-e, e, z0);
  return {
    top: [A1, B1, C1, D1],
    left: [C1, B1, B0, C0],
    right: [A1, B1, B0, A0],
  };
}

export function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// Trace a rounded polygon (arcTo) WITHOUT beginPath — so several can be added to
// one path (e.g. a rounded clip region over multiple pieces).
export function traceRounded(ctx, pts, radius) {
  const n = pts.length;
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const s = mid(pts[0], pts[1]);
  ctx.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) {
    const cur = pts[(i + 1) % n];
    const nxt = pts[(i + 2) % n];
    const m = mid(cur, nxt);
    ctx.arcTo(cur[0], cur[1], m[0], m[1], radius);
  }
  ctx.closePath();
}

// Rounded polygon via arcTo — the canvas analogue of the explorer's
// roundedPolygonPath. Corners round up to `radius` (auto-clamped by arcTo).
export function roundedPoly(ctx, pts, radius) {
  if (pts.length < 3 || radius <= 0) {
    poly(ctx, pts);
    return;
  }
  ctx.beginPath();
  traceRounded(ctx, pts, radius);
}

// Deterministic per-cell RNG from the Pattern seed, cell index and a salt.
export function cellSeeded(seed, index, salt = 0) {
  return mulberry32((((seed * 2654435761) ^ (index * 40503) ^ (salt * 974711)) >>> 0) || 1);
}
