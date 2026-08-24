// TOTEM — the afolu-explorer symbol, in two variants.
//   stocks — a vertical stack of isometric cubes (rounded hex silhouette, ground
//            fill so upper cubes occlude, teal outline, internal iso "Y"). In a
//            Grid it's a single block whose height varies.
//   fluxes — a regular-hexagon central piece (emission top / removal bottom)
//            topped by chevron bands; the fill is the net of emissions − removals
//            (rounded to match the outlines). In a Grid it's just the central
//            hexagon, its gap breaking at a varying height.
// Pool variability changes the proportion of each pool (cube heights, chevron
// thicknesses). In Rows the totem is turned 90°.
import { cellSeeded, roundedPoly, traceRounded, clamp, EASE_REVEAL, sweepProgress } from "../render/draw-utils.js";

// how much of a totem's reveal window is spent spreading its blocks out
const BLOCK_SPREAD = 0.6;

// The afolu-explorer reveal: scaleY 0 -> 1 about an anchor, on its easing curve.
// Applied per BLOCK rather than to the whole totem, so each cube grows from its
// own base and each flux piece from its own inner edge.
function revealScale(ctx, anchorY, f) {
  if (f >= 1) return false;
  const s = EASE_REVEAL(f);
  ctx.save();
  ctx.translate(0, anchorY);
  ctx.scale(1, Math.max(s, 0.0001));
  ctx.translate(0, -anchorY);
  return true;
}

const SQRT3 = Math.sqrt(3);
const TOPSKEW = 0.24; // fixed iso skew
const FILL = 0.8; // symbol fills this fraction of its cell (non-grid); Gap sizes the cell
const GRID_FILL = 1.0; // grid symbols fill their cell; Gap creates the spacing
// line weight is proportional to the symbol's width; default (strokeWidth 2) ≈ 1.4%
const strokePx = (p, size) => Math.max(0.75, p.strokeWidth * size * 0.007);

export default {
  id: "totem",
  label: "Totem",
  variants: [
    { id: "stocks", label: "Stocks" },
    { id: "fluxes", label: "Fluxes" },
  ],
  defaults: {
    pools: 5,
    gapRatio: 0.18,
    emis: 3,
    rem: 2,
    poolVar: 0.4,
    netFill: true,
    strokeWidth: 2,
  },
  controls: [
    { key: "pools", label: "Stocks pools (cubes)", type: "int", min: 1, max: 20, step: 1, variants: ["stocks"] },
    { key: "gapRatio", label: "Stocks · overlap gap", type: "range", min: 0, max: 0.4, step: 0.01, variants: ["stocks"] },
    { key: "emis", label: "Emission pools", type: "int", min: 1, max: 12, step: 1, variants: ["fluxes"] },
    { key: "rem", label: "Removal pools", type: "int", min: 1, max: 12, step: 1, variants: ["fluxes"] },
    { key: "poolVar", label: "Pool variability", type: "range", min: 0, max: 1, step: 0.01 },
    { key: "netFill", label: "Fluxes · net fill", type: "toggle", variants: ["fluxes"] },
    { key: "strokeWidth", label: "Line weight", type: "range", min: 0.5, max: 6, step: 0.1 },
  ],
  draw(ctx, env) {
    if (env.layout === "rows") {
      const cx = env.x + env.w / 2 + (env.cdx || 0);
      const cy = env.y + env.h / 2 + (env.cdy || 0);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 2);
      drawVariant(ctx, { ...env, x: -env.h / 2, y: -env.w / 2, w: env.h, h: env.w, cdx: 0, cdy: 0 });
      ctx.restore();
    } else {
      drawVariant(ctx, env);
    }
  },
};

function drawVariant(ctx, env) {
  if (env.variant === "fluxes") {
    if (env.layout === "grid") drawFluxHexCell(ctx, env);
    else drawFluxes(ctx, env);
  } else {
    drawStocks(ctx, env);
  }
}

// ── stocks ────────────────────────────────────────────────────────────────────
function drawStocks(ctx, { x, y, w, h, palette, params: p, cdx = 0, cdy = 0, layout, index = 0, seed = 1,
                          reveal = 1 }) {
  const cx = x + w / 2 + cdx;
  const grid = layout === "grid";
  const n = grid ? 1 : Math.round(p.pools);
  let width = grid ? Math.min(w, h) * GRID_FILL : Math.min(w * FILL, h * 0.5);
  let topSkew = width * TOPSKEW;
  let gap = width * p.gapRatio;
  const sw = strokePx(p, width); // pre-fit width → consistent with fluxes

  const rnd = cellSeeded(seed, index, 1);
  const maxBody = width - 2 * topSkew; // full cube silhouette — never taller than this
  const base = maxBody * (grid ? 0.72 : 0.62);
  let bodies = Array.from({ length: n }, () =>
    clamp(base * (1 + p.poolVar * (rnd() * 2 - 1)), width * 0.06, maxBody)
  );

  // fit only when stacking (grid blocks may run taller than the cell)
  const total0 = () => bodies.reduce((s, b) => s + b, 0) + (n - 1) * gap + 2 * topSkew;
  if (!grid && total0() > h * 0.92) {
    const f = (h * 0.92) / total0();
    width *= f; topSkew *= f; gap *= f;
    bodies = bodies.map((b) => b * f);
  }

  const minBody = Math.min(...bodies);
  const radius = Math.max(1.2, Math.min(width * 0.06, minBody * 0.35));
  let yTop = y + h / 2 - total0() / 2 + cdy;

  const cubes = [];
  for (let i = 0; i < n; i++) {
    const bh = bodies[i];
    cubes.push({
      silhouette: [
        [cx, yTop],
        [cx + width / 2, yTop + topSkew],
        [cx + width / 2, yTop + topSkew + bh],
        [cx, yTop + topSkew * 2 + bh],
        [cx - width / 2, yTop + topSkew + bh],
        [cx - width / 2, yTop + topSkew],
      ],
      topBottom: [cx, yTop + topSkew * 2],
      topLeft: [cx - width / 2, yTop + topSkew],
      topRight: [cx + width / 2, yTop + topSkew],
      frontMid: [cx, yTop + topSkew * 2 + bh],
    });
    yTop += bh + gap;
  }

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = sw;
  const baseAlpha = ctx.globalAlpha; // the opacity control's value
  for (let i = cubes.length - 1; i >= 0; i--) {
    const c = cubes[i];
    // reveal runs bottom-of-stack upward; each cube grows from its own base
    const f = sweepProgress(reveal, cubes.length - 1 - i, cubes.length, BLOCK_SPREAD);
    if (f <= 0) continue;
    const sc = revealScale(ctx, c.frontMid[1], f);
    // opaque background fill (ignores the opacity control) so a front cube always
    // hides the lines of the cubes behind it, even at reduced opacity
    roundedPoly(ctx, c.silhouette, radius);
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.cubeFill;
    ctx.fill();
    ctx.globalAlpha = baseAlpha;
    ctx.strokeStyle = palette.cubeStroke;
    ctx.stroke();
    ctx.save();
    roundedPoly(ctx, c.silhouette, radius);
    ctx.clip();
    ctx.beginPath();
    seg(ctx, c.topBottom, c.topLeft);
    seg(ctx, c.topBottom, c.topRight);
    seg(ctx, c.topBottom, c.frontMid);
    ctx.stroke();
    ctx.restore();
    if (sc) ctx.restore();
  }
}

// ── fluxes (full totem) ───────────────────────────────────────────────────────
function drawFluxes(ctx, { x, y, w, h, palette, params: p, cdx = 0, cdy = 0, index = 0, seed = 1,
                          reveal = 1 }) {
  const cx = x + w / 2 + cdx;
  let W = Math.min(w * FILL, h * 0.5);
  const sw = strokePx(p, W); // pre-fit width → consistent with stocks
  let Rc = W / SQRT3;
  let peak = 0.5 * Rc;
  let gap = W * 0.1;
  let pieceGap = W * 0.05;

  const rnd = cellSeeded(seed, index, 2);
  const ne = Math.round(p.emis);
  const nr = Math.round(p.rem);
  const baseOuter = W * 0.18;
  const outerTh = () => Math.max(W * 0.03, baseOuter * (1 + p.poolVar * (rnd() * 2 - 1) * 1.6));
  let central = 0.5 * Rc - gap / 2; // fixed → central piece stays a regular hexagon
  let emisOuter = Array.from({ length: ne - 1 }, outerTh);
  let remOuter = Array.from({ length: nr - 1 }, outerTh);

  const emisExt = () => central + peak + emisOuter.reduce((s, v) => s + v, 0) + emisOuter.length * pieceGap;
  const remExt = () => central + peak + remOuter.reduce((s, v) => s + v, 0) + remOuter.length * pieceGap;
  const full = emisExt() + remExt() + gap;
  if (full > h * 0.92) {
    const f = (h * 0.92) / full;
    W *= f; Rc *= f; peak *= f; gap *= f; pieceGap *= f; central *= f;
    emisOuter = emisOuter.map((v) => v * f);
    remOuter = remOuter.map((v) => v * f);
  }

  const left = cx - W / 2;
  const cy = y + h / 2 + cdy;
  const minTh = Math.min(central, ...emisOuter, ...remOuter, peak);
  const radius = Math.max(1.2, Math.min(W * 0.05, minTh * 0.35));
  const scr = (pts) => pts.map(([lx, ly]) => [left + lx, ly]);

  const emis = [];
  const emisAnchor = [];                 // each piece's inner edge — it grows outward from there
  let yBot = cy - gap / 2;
  emis.push(houseUp(yBot, central, peak, W)); emisAnchor.push(yBot);
  yBot -= central;
  for (const th of emisOuter) {
    yBot -= pieceGap;
    emis.push(chevUp(yBot, yBot - peak, th, W)); emisAnchor.push(yBot);
    yBot -= th;
  }
  const rem = [];
  const remAnchor = [];
  let yTop = cy + gap / 2;
  rem.push(houseDown(yTop, central, peak, W)); remAnchor.push(yTop);
  yTop += central;
  for (const th of remOuter) {
    yTop += pieceGap;
    rem.push(chevDown(yTop, yTop + peak, th, W)); remAnchor.push(yTop);
    yTop += th;
  }

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = sw;

  const net = emisOuter.reduce((s, v) => s + v, 0) - remOuter.reduce((s, v) => s + v, 0);
  if (p.netFill && Math.abs(net) > 0.5) {
    const up = net > 0;
    const scFill = revealScale(ctx, cy, reveal);   // the fill grows from the zero line
    ctx.save();
    ctx.beginPath();
    for (const pts of up ? emis : rem) traceRounded(ctx, scr(pts), radius); // rounded clip
    ctx.clip("nonzero");
    const fillPts = up ? houseUp(cy - gap / 2, Math.abs(net), peak, W) : houseDown(cy + gap / 2, Math.abs(net), peak, W);
    roundedPoly(ctx, scr(fillPts), radius);
    ctx.fillStyle = up ? palette.source : palette.sink;
    ctx.globalAlpha *= 0.9; // multiply the inherited opacity; restore() resets it
    ctx.fill();
    ctx.restore();
    if (scFill) ctx.restore();
  }

  // both sides reveal centre-outward at the same time
  const piece = (pts, anchor, k, count, color) => {
    const f = sweepProgress(reveal, k, count, BLOCK_SPREAD);
    if (f <= 0) return;
    const sc = revealScale(ctx, anchor, f);
    roundedPoly(ctx, scr(pts), radius);
    ctx.strokeStyle = color;
    ctx.stroke();
    if (sc) ctx.restore();
  };
  emis.forEach((pts, k) => piece(pts, emisAnchor[k], k, emis.length, palette.source));
  rem.forEach((pts, k) => piece(pts, remAnchor[k], k, rem.length, palette.sink));
}

// ── fluxes in a grid: the central regular hexagon, gap at a varying height ─────
function drawFluxHexCell(ctx, { x, y, w, h, palette, params: p, cdx = 0, cdy = 0, cellFactor = 0.5 }) {
  const cx = x + w / 2 + cdx;
  const cy = y + h / 2 + cdy;
  const W = Math.min(w, (h * SQRT3) / 2) * GRID_FILL;
  const Rc = W / SQRT3;
  const peak = 0.5 * Rc;
  const scr = (pts) => pts.map(([lx, ly]) => [cx - W / 2 + lx, ly]);

  const gap = W * 0.08;
  const upperVert = cy - 0.5 * Rc;
  const lowerVert = cy + 0.5 * Rc;
  const minRect = Rc * 0.16;
  const bandTop = upperVert + minRect + gap / 2;
  const bandBot = lowerVert - minRect - gap / 2;
  // pool variability controls how far the gap breaks off-centre (net proportion);
  // its sign (which pool wins) still varies per cell so colours alternate at 0.
  const raw = cellFactor * 2 - 1;
  const breakY = clamp(cy + raw * p.poolVar * Rc * 0.5, bandTop, bandBot);
  const splitTop = breakY - gap / 2;
  const splitBot = breakY + gap / 2;
  const emisRect = splitTop - upperVert;
  const remRect = lowerVert - splitBot;

  const emis = houseUp(splitTop, emisRect, peak, W);
  const rem = houseDown(splitBot, remRect, peak, W);
  const radius = Math.max(1.2, Math.min(W * 0.05, Math.min(emisRect, remRect) * 0.35));
  const sw = strokePx(p, Math.min(w, h) * GRID_FILL); // match grid stocks stroke

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = sw;

  if (p.netFill) {
    const up = raw >= 0;
    const a = ctx.globalAlpha; // preserve inherited opacity
    roundedPoly(ctx, scr(up ? emis : rem), radius);
    ctx.fillStyle = up ? palette.source : palette.sink;
    ctx.globalAlpha = a * 0.9;
    ctx.fill();
    ctx.globalAlpha = a;
  }
  roundedPoly(ctx, scr(emis), radius);
  ctx.strokeStyle = palette.source;
  ctx.stroke();
  roundedPoly(ctx, scr(rem), radius);
  ctx.strokeStyle = palette.sink;
  ctx.stroke();
}

// piece geometry, local x in 0..W
const houseUp = (yBot, rect, peak, W) => [
  [0, yBot], [W, yBot], [W, yBot - rect], [W / 2, yBot - rect - peak], [0, yBot - rect],
];
const houseDown = (yTop, rect, peak, W) => [
  [0, yTop], [W, yTop], [W, yTop + rect], [W / 2, yTop + rect + peak], [0, yTop + rect],
];
const chevUp = (yShoulder, yPeak, th, W) => [
  [0, yShoulder], [W / 2, yPeak], [W, yShoulder], [W, yShoulder - th], [W / 2, yPeak - th], [0, yShoulder - th],
];
const chevDown = (yShoulder, yPeak, th, W) => [
  [0, yShoulder], [W / 2, yPeak], [W, yShoulder], [W, yShoulder + th], [W / 2, yPeak + th], [0, yShoulder + th],
];

function seg(ctx, a, b) {
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
}
