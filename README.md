# AFOLU Identity

A small generative-identity toolkit for the AFOLU projects. It reproduces the two
signature motifs — the **wheel** from `afolu-introduction` and the **totems** from
`afolu-explorer` — plus **grids** and **banded panels**, in the two projects'
palettes, and exports them for slides, social, banners, print and animation.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/ (relative paths, Pages-ready)
```

## How it's structured
Compose an image by choosing, in order:

1. **Symbol** — which motif, rebuilt from the source projects:
   - **Wheel** (`afolu-introduction`) — a donut of fine "quantum" line-marks:
     an emission (source) arc and a removal (sink) arc around an empty hole.
     - variant **Wheel** — the radial donut.
     - variant **Bar** — the same marks straightened into a column (emissions up,
       removals down from a zero line). Tiled by the Columns pattern this becomes
       the banded-panel look.
   - **Totem** (`afolu-explorer`) — pick one or both:
     - **Stocks** — a vertical stack of isometric cubes (rounded hex silhouette,
       ground fill, teal outline, internal iso "Y"), heights per pool.
     - **Fluxes** — a house (emission up / removal down) topped by chevron bands,
       growing from a zero line, with a source/sink net fill.
2. **Pattern** — how the symbol tiles the canvas: **One** · **Columns** · **Rows**
   · **Grid**. "One" with both totem variants shows them side by side.
   Pattern controls: count / cols·rows, gap, **zoom** (content can overflow the
   frame), **variability** (totals differ across cells — wheels keep a fixed hole
   and vary their outer radius), **centre variation** (offsets each symbol along
   the cross-axis in Rows/Columns), and a **seed**. Grid is a hex/brick grid
   (alternate rows shifted half a cell). Behaviours that change by pattern:
   - **Bar** is vertical, but horizontal in **Rows**, and squared in **Grid**.
   - **Totems** turn 90° in **Rows**. In **Grid**, Stocks becomes a single block
     (varying height) and Fluxes becomes just the central hexagon (its gap breaking
     at a varying height).
3. **Palette**:
   - **Grove** (default) — off-white ground, amber source, green sink. A balanced
     diverging scale: the three brand greens are fixed and the warm arm mirrors
     them in CIELAB lightness and chroma, so a step on one side is the same
     perceptual size as the step opposite it. Note this costs red-green
     colour-blind readers the lightness cue that would otherwise separate the two
     arms — fine for identity work, not for encoding sign on a map.
   - **Earth** — cream ground, brown/gold source, teal sink (from `afolu-introduction`).
   - **Purples** — purple ground, pink source, teal sink (from `afolu-explorer`).

## QA
`node scripts/preview.mjs` renders a spread of scenes to `.preview/*.png` headlessly
(via `@napi-rs/canvas`) for eyeballing without a browser.

## Animation
Compositions are **static by default**. Press **Play** in the Animation panel to
run a one-shot reveal, which settles on the finished composition; pressing Play
again replays it from the start.

- **Wheels** — emissions sweep from the left, removals from the right, both
  completing at once; each line grows outward from the hole.
- **Bars** — each mark extends from its own centre, and the stack builds outward
  from the zero line.
- **Totems** — each block grows individually on `afolu-explorer`'s easing curve:
  cubes from their own base upward, flux pieces from their inner edge outward.

**Reveal** and **Hold** set the timing; **Cell stagger** cascades multi-cell
patterns (shuffled off the layout seed in Grid, reading order in Rows/Columns).
With both totem variants active, each stocks/fluxes pair reveals together.

## Export
- **PNG** / **PNG @2×** — full format resolution, supersampled for crisp line art.
- **MP4** — one pass via `MediaRecorder` (Chrome 126+ / Safari; Firefox is WebM-only).
- **WebM** — the same, in VP9/VP8.
- **GIF** — one loop, 256-colour, capped to a sensible edge for file size.

Formats cover Slides (16:9, 4:3), Social (1:1, 4:5, 9:16), Banners and Print
(A4/A3 @300dpi), plus a custom W×H. The renderer is resolution-independent, so
every pattern scales identically from the preview to a large print.

## Architecture
```
src/
  palettes.js            earth + purples, lifted from the source repos
  formats.js             export size presets
  layout.js              the Pattern: one / columns / rows / grid → cells
  state.js               scene state + pub/sub
  symbols/               wheel · totem (shared interface)
  render/
    renderer.js          preview canvas, clock, compose(layout × symbol)
    draw-utils.js        RNG, colour ramps, rounded polygons, iso helpers
  export/                image (png) · gif · video (mp4 / webm)
  ui/controls.js         control panel built from the registries
  main.js                wiring
```

Each symbol module exports `{ id, label, variants, defaults, controls, draw(ctx, env) }`
where `env = { x, y, w, h, palette, params, variant, index, t }` — the renderer lays
the format into cells (the Pattern) and calls `draw` once per cell, cycling the
selected variants. `t` is the 0..1 loop phase, so the same `draw` powers the live
preview and every export (PNG / WebM / GIF).
