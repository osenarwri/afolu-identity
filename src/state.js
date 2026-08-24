// Central scene state with a tiny pub/sub. Params are kept per-symbol so
// switching symbols preserves each one's settings.
import { PALETTES, DEFAULT_PALETTE } from "./palettes.js";
import { getFormat, DEFAULT_FORMAT } from "./formats.js";
import { SYMBOLS, DEFAULT_SYMBOL } from "./symbols/index.js";
import { DEFAULT_LAYOUT } from "./layout.js";

function initialParams() {
  const out = {};
  for (const [id, s] of Object.entries(SYMBOLS)) out[id] = { ...s.defaults };
  return out;
}

export const state = {
  symbol: DEFAULT_SYMBOL,
  variant: { line: "wheel", totem: { stocks: true, fluxes: true } },
  paletteId: DEFAULT_PALETTE,
  layout: {
    mode: DEFAULT_LAYOUT,
    count: 6,
    cols: 6,
    rows: 4,
    gap: 0.08,
    margin: 0.06,
    zoom: 1, // canvas zoom (shown under Format)
    centerVar: 0, // cross-axis centre offset in rows/columns
    seed: 1, // global per-cell randomness
  },
  formatId: DEFAULT_FORMAT,
  custom: { w: 1920, h: 1080, on: false },
  bgMode: "bg",
  opacity: 1,
  params: initialParams(),
  // Reveal animation. Static by default; the loop is reveal + hold seconds.
  anim: { play: false, reveal: 2.4, hold: 1.2, stagger: 0.35, fps: 30 },
  _subs: new Set(),
};

export function subscribe(fn) {
  state._subs.add(fn);
  return () => state._subs.delete(fn);
}
export function notify() {
  for (const fn of state._subs) fn(state);
}

export function activeVariants() {
  if (state.symbol === "line") return [state.variant.line];
  const v = state.variant.totem;
  const list = Object.keys(v).filter((k) => v[k]);
  return list.length ? list : ["stocks"];
}

export function scene() {
  const format = state.custom.on
    ? { id: "custom", label: "Custom", w: state.custom.w, h: state.custom.h }
    : getFormat(state.formatId);
  const variants = activeVariants();
  return {
    symbol: state.symbol,
    variants,
    palette: PALETTES[state.paletteId],
    layout: state.layout,
    format,
    params: state.params[state.symbol],
    bgMode: state.bgMode,
    opacity: state.opacity,
    // `duration` is derived so the GIF/video exporters keep working unchanged
    anim: { ...state.anim, duration: state.anim.reveal + state.anim.hold },
    name: `afolu-${state.symbol}-${variants.join("+")}-${state.layout.mode}-${state.paletteId}-${format.id}`,
  };
}
