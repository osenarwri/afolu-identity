// The renderer owns the preview <canvas>, the animation clock and the single
// draw entry point used by preview and every export path. It lays the format out
// into cells (the Pattern), applies zoom, and draws the chosen Symbol into each
// cell — cycling variants and applying per-cell magnitude / centre variation.
import { SYMBOLS } from "../symbols/index.js";
import { computeCells } from "../layout.js";
import { mulberry32, clamp } from "./draw-utils.js";

const cellRand = (seed, i, salt) =>
  mulberry32(((seed * 2654435761 + i * 40503 + salt * 974711) >>> 0) || 1)();

// LINEAR reveal progress for cell `i` of `n`. Easing is applied once downstream
// (sweepProgress for lines, revealScale for totems) — easing here too would
// compound and make everything snap in. The cascade is fitted INSIDE the reveal
// window, so the loop stays reveal + hold however much stagger is dialled in.
// Not playing -> 1, i.e. the composition draws complete (static by default).
// Cascade order. Rows/Columns keep reading order (it reads as a sweep); Grid is
// shuffled off the layout seed, so the seed control reshuffles the timing too.
let _rankCache = { key: null, rank: null };
function cascadeRank(i, n, mode, seed) {
  if (mode !== "grid" || n < 2) return i;
  const key = `${n}:${seed}`;
  if (_rankCache.key !== key) {
    const order = Array.from({ length: n }, (_, k) => k);
    const rnd = mulberry32(((seed * 2654435761 + 7919) >>> 0) || 1);
    for (let k = n - 1; k > 0; k--) {            // seeded Fisher-Yates
      const j = Math.floor(rnd() * (k + 1));
      [order[k], order[j]] = [order[j], order[k]];
    }
    const rank = new Array(n);
    order.forEach((cell, r) => { rank[cell] = r; });
    _rankCache = { key, rank };
  }
  return _rankCache.rank[i];
}

function cellReveal(t, i, n, anim) {
  if (!anim?.play) return 1;
  const total = Math.max(0.01, anim.reveal + anim.hold);
  const spread = anim.reveal * clamp(anim.stagger ?? 0, 0, 0.85);
  const grow = Math.max(0.05, anim.reveal - spread);
  const start = n > 1 ? spread * (i / (n - 1)) : 0;
  return clamp((t * total - start) / grow, 0, 1);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.scene = null;
    this.t = 0;
    this.clock0 = null;
    this._raf = null;
  }

  setScene(scene) {
    this.scene = scene;
    this.layout();
  }

  layout() {
    if (!this.scene) return;
    const { w, h } = this.scene.format;
    const box = this.canvas.parentElement.getBoundingClientRect();
    const ar = w / h;
    let cw = box.width;
    let ch = cw / ar;
    if (ch > box.height) {
      ch = box.height;
      cw = ch * ar;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
    this.canvas.width = Math.max(1, Math.round(cw * dpr));
    this.canvas.height = Math.max(1, Math.round(ch * dpr));
    this.previewScale = (cw / w) * dpr;
  }

  start() {
    if (this._raf) return;
    const loop = (ts) => {
      if (this.clock0 == null) this.clock0 = ts;
      const anim = this.scene?.anim;
      const playing = !!anim?.play;
      if (playing && !this._wasPlaying) { this.clock0 = ts; this.t = 0; }  // Play restarts the reveal
      this._wasPlaying = playing;
      if (playing) {
        const elapsed = (ts - this.clock0) / 1000;
        if (elapsed >= anim.duration) {
          this.t = 1;              // settle on the finished composition…
          this.onEnd?.();          // …and let the app clear `play` / relabel the button
        } else {
          this.t = elapsed / anim.duration;
        }
      }
      this.renderTo(this.ctx, this.previewScale, this.t);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  renderTo(ctx, scale, t) {
    const s = this.scene;
    if (!s) return;
    const { w, h } = s.format;
    const L = s.layout;

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (s.bgMode !== "transparent") {
      ctx.fillStyle = s.bgMode === "alt" ? s.palette.bgAlt : s.palette.bg;
      ctx.fillRect(0, 0, w, h);
    }

    // zoom about the frame centre (content can overflow the frame)
    ctx.save();
    const zoom = L.zoom || 1;
    if (zoom !== 1) {
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -h / 2);
    }
    ctx.globalAlpha = s.opacity ?? 1; // symbols only; background stays opaque

    const symbol = SYMBOLS[s.symbol];
    const list = s.variants.length ? s.variants : [symbol.variants[0].id];
    const cells = computeCells(L, w, h, L.mode === "one" ? list.length : 1);
    // Variants cycle across cells, so a stocks/fluxes pair occupies consecutive
    // cells. Group by pair so both halves reveal together rather than in sequence.
    const groups = Math.max(1, Math.ceil(cells.length / list.length));
    const multi = cells.length > 1;
    const seed = L.seed || 1;

    cells.forEach((cell, i) => {
      const cFrac = multi ? (L.centerVar || 0) * (cellRand(seed, i, 1) * 2 - 1) : 0;
      let cdx = 0;
      let cdy = 0;
      if (L.mode === "columns") cdy = cFrac * cell.h * 0.42;
      else if (L.mode === "rows") cdx = cFrac * cell.w * 0.42;

      symbol.draw(ctx, {
        ...cell,
        palette: s.palette,
        params: s.params,
        variant: list[i % list.length],
        index: i,
        t,
        reveal: cellReveal(t, cascadeRank(Math.floor(i / list.length), groups, L.mode, seed),
                           groups, s.anim),
        animOn: !!s.anim?.play,
        layout: L.mode,
        seed,
        cdx,
        cdy,
        cellFactor: cellRand(seed, i, 2),
      });
    });

    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  renderOffscreen(t, mult = 1) {
    const { w, h } = this.scene.format;
    const c = document.createElement("canvas");
    c.width = Math.round(w * mult);
    c.height = Math.round(h * mult);
    const ctx = c.getContext("2d");
    this.renderTo(ctx, mult, t);
    return c;
  }
}
