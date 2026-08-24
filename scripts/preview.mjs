// Headless render of a few scenes to PNGs, for visual QA without a browser.
// Mirrors renderer.renderTo (zoom + per-cell magnitude / centre variation).
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync, mkdirSync } from "node:fs";
import { SYMBOLS } from "../src/symbols/index.js";
import { PALETTES } from "../src/palettes.js";
import { computeCells } from "../src/layout.js";
import { mulberry32 } from "../src/render/draw-utils.js";

const OUT = new URL("../.preview/", import.meta.url);
mkdirSync(OUT, { recursive: true });
const cellRand = (seed, i, salt) => mulberry32(((seed * 2654435761 + i * 40503 + salt * 974711) >>> 0) || 1)();

function renderScene({ symbol, variants, paletteId, layout, w, h, params = {}, bg = "bg" }) {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const palette = PALETTES[paletteId];
  ctx.fillStyle = bg === "alt" ? palette.bgAlt : palette.bg;
  ctx.fillRect(0, 0, w, h);
  const sym = SYMBOLS[symbol];
  const p = { ...sym.defaults, ...params };
  const L = layout;

  ctx.save();
  if ((L.zoom || 1) !== 1) {
    ctx.translate(w / 2, h / 2);
    ctx.scale(L.zoom, L.zoom);
    ctx.translate(-w / 2, -h / 2);
  }
  const cells = computeCells(L, w, h, L.mode === "one" ? variants.length : 1);
  const multi = cells.length > 1;
  const seed = L.seed || 1;
  cells.forEach((cell, i) => {
    const cFrac = multi ? (L.centerVar || 0) * (cellRand(seed, i, 1) * 2 - 1) : 0;
    let cdx = 0, cdy = 0;
    if (L.mode === "columns") cdy = cFrac * cell.h * 0.42;
    else if (L.mode === "rows") cdx = cFrac * cell.w * 0.42;
    sym.draw(ctx, {
      ...cell, palette, params: p, variant: variants[i % variants.length], index: i, t: 0,
      layout: L.mode, seed, cdx, cdy, cellFactor: cellRand(seed, i, 2),
    });
  });
  ctx.restore();
  return canvas;
}

const L = (mode, extra = {}) => ({
  mode, count: 6, cols: 6, rows: 4, gap: 0.08, margin: 0.06,
  zoom: 1, variability: 0, centerVar: 0, seed: 1, ...extra,
});

const scenes = [
  { name: "wheel-one-earth", symbol: "line", variants: ["wheel"], paletteId: "earth", layout: L("one"), w: 1080, h: 1080 },
  { name: "wheel-grid-hex", symbol: "line", variants: ["wheel"], paletteId: "earth", layout: L("grid", { cols: 5, rows: 3, gap: 0.05, variability: 0.5 }), w: 1600, h: 900 },
  { name: "wheel-grid-zoom", symbol: "line", variants: ["wheel"], paletteId: "purples", layout: L("grid", { cols: 4, rows: 3, gap: 0.06, zoom: 2 }), w: 1600, h: 900 },
  { name: "bar-columns-earth", symbol: "line", variants: ["bar"], paletteId: "earth", layout: L("columns", { count: 7, gap: 0.1, centerVar: 0.5 }), w: 1600, h: 900 },
  { name: "bar-rows-earth", symbol: "line", variants: ["bar"], paletteId: "earth", layout: L("rows", { count: 5, gap: 0.12 }), w: 1200, h: 1200 },
  { name: "bar-grid-square", symbol: "line", variants: ["bar"], paletteId: "purples", layout: L("grid", { cols: 5, rows: 3, gap: 0.06 }), w: 1600, h: 900 },
  { name: "stocks-cols-var", symbol: "totem", variants: ["stocks"], paletteId: "purples", layout: L("columns", { count: 6, gap: 0.12, variability: 0.6, centerVar: 0.4 }), w: 1600, h: 900 },
  { name: "stocks-grid-blocks", symbol: "totem", variants: ["stocks"], paletteId: "purples", layout: L("grid", { cols: 7, rows: 4, gap: 0.04, variability: 0.7 }), w: 1600, h: 900 },
  { name: "stocks-rows-rot", symbol: "totem", variants: ["stocks"], paletteId: "purples", layout: L("rows", { count: 4, gap: 0.12 }), w: 1200, h: 1000 },
  { name: "fluxes-cols", symbol: "totem", variants: ["fluxes"], paletteId: "purples", layout: L("columns", { count: 6, gap: 0.12, variability: 0.4 }), w: 1600, h: 900 },
  { name: "fluxes-grid-hex", symbol: "totem", variants: ["fluxes"], paletteId: "purples", layout: L("grid", { cols: 7, rows: 4, gap: 0.05 }), w: 1600, h: 900 },
  { name: "fluxes-rows-rot", symbol: "totem", variants: ["fluxes"], paletteId: "purples", layout: L("rows", { count: 4, gap: 0.12 }), w: 1200, h: 1000 },
];

for (const s of scenes) {
  writeFileSync(new URL(`${s.name}.png`, OUT), renderScene(s).toBuffer("image/png"));
  console.log("wrote", s.name);
}
