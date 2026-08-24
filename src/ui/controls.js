// Control panel, built from the symbol / palette / format / layout registries and
// wired back into shared state. Hierarchy: Symbol → Variant → Pattern → Palette.
import { PALETTE_LIST } from "../palettes.js";
import { FORMAT_GROUPS } from "../formats.js";
import { SYMBOL_LIST, SYMBOLS } from "../symbols/index.js";
import { LAYOUTS } from "../layout.js";
import { state, notify, activeVariants } from "../state.js";

export function buildControls(root, { onExport }) {
  let animOpen = false;
  const change = () => notify();
  const rebuild = () => {
    render();
    notify();
  };

  function render() {
    root.innerHTML = "";
    root.append(
      section("Symbol", symbolButtons()),
      section("Variant", variantControls()),
      section("Parameters", paramControls()),
      section("Pattern", layoutControls()),
      section("Palette", paletteControls()),
      section("Background", bgButtons()),
      section("Format", formatControls()),
      section("Animation", animControls()),
      section("Export", exportControls(onExport))
    );
  }

  function symbolButtons() {
    return btnGroup(
      SYMBOL_LIST.map((s) => ({ v: s.id, t: s.label })),
      state.symbol,
      (v) => {
        state.symbol = v;
        rebuild();
      }
    );
  }

  function variantControls() {
    if (state.symbol === "line") {
      return btnGroup(
        SYMBOLS.line.variants.map((v) => ({ v: v.id, t: v.label })),
        state.variant.line,
        (v) => {
          state.variant.line = v;
          rebuild(); // parameter visibility depends on the variant
        }
      );
    }
    // totem: multi-select, keep at least one
    const wrap = el("div", "stack");
    for (const v of SYMBOLS.totem.variants) {
      wrap.append(
        checkbox(v.label, state.variant.totem[v.id], (on) => {
          const next = { ...state.variant.totem, [v.id]: on };
          if (!next.stocks && !next.fluxes) return void rebuild(); // ignore, re-sync UI
          state.variant.totem = next;
          rebuild();
        })
      );
    }
    return wrap;
  }

  function layoutControls() {
    const wrap = el("div", "stack");
    wrap.append(
      btnGroup(
        LAYOUTS.map((l) => ({ v: l.id, t: l.label })),
        state.layout.mode,
        (v) => {
          state.layout.mode = v;
          rebuild();
        }
      )
    );
    const L = state.layout;
    if (L.mode === "columns" || L.mode === "rows") {
      wrap.append(labeledInt("Count", L.count, 1, 60, (v) => (L.count = v, change())));
    }
    if (L.mode === "grid") {
      // rows are derived from columns + aspect so the grid keeps a square-cell structure
      wrap.append(labeledInt("Columns", L.cols, 1, 60, (v) => (L.cols = v, change())));
    }
    wrap.append(labeledRange("Gap", L.gap, 0, 0.4, 0.005, (v) => (L.gap = v, change())));
    if (L.mode === "columns" || L.mode === "rows") {
      wrap.append(labeledRange("Centre variation", L.centerVar, 0, 1, 0.01, (v) => (L.centerVar = v, change())));
    }
    wrap.append(labeledInt("Seed", L.seed, 1, 999, (v) => (L.seed = v, change())));
    return wrap;
  }

  function paletteControls() {
    const wrap = el("div", "stack");
    wrap.append(
      btnGroup(
        PALETTE_LIST.map((p) => ({ v: p.id, t: p.label })),
        state.paletteId,
        (v) => {
          state.paletteId = v;
          change();
        }
      )
    );
    wrap.append(labeledRange("Opacity", state.opacity, 0, 1, 0.01, (v) => (state.opacity = v, change())));
    return wrap;
  }

  function bgButtons() {
    return btnGroup(
      [
        { v: "bg", t: "Base" },
        { v: "alt", t: "Alt" },
        { v: "transparent", t: "None" },
      ],
      state.bgMode,
      (v) => {
        state.bgMode = v;
        change();
      }
    );
  }

  function formatControls() {
    const wrap = el("div", "stack");
    const sel = el("select", "select");
    for (const g of FORMAT_GROUPS) {
      const og = document.createElement("optgroup");
      og.label = g.group;
      for (const it of g.items) og.append(new Option(it.label, it.id));
      sel.append(og);
    }
    sel.value = state.formatId;
    sel.disabled = state.custom.on;
    sel.onchange = () => {
      state.formatId = sel.value;
      change();
    };
    wrap.append(sel);

    const row = el("div", "row");
    row.append(
      checkbox("Custom", state.custom.on, (on) => {
        state.custom.on = on;
        sel.disabled = on;
        change();
      }),
      numInput(state.custom.w, (v) => (state.custom.w = v, state.custom.on && change())),
      span("×"),
      numInput(state.custom.h, (v) => (state.custom.h = v, state.custom.on && change()))
    );
    wrap.append(row);
    wrap.append(labeledRange("Canvas zoom", state.layout.zoom, 0.2, 6, 0.05, (v) => (state.layout.zoom = v, change())));
    return wrap;
  }

  function paramControls() {
    const def = SYMBOLS[state.symbol];
    const p = state.params[state.symbol];
    const active = activeVariants();
    const wrap = el("div", "stack");
    for (const c of def.controls) {
      if (c.variants && !c.variants.some((v) => active.includes(v))) continue;
      wrap.append(control(c, p, change));
    }
    const reset = el("button", "ghost", "Reset to defaults");
    reset.onclick = () => {
      state.params[state.symbol] = { ...def.defaults };
      rebuild();
    };
    wrap.append(reset);
    return wrap;
  }

  function animControls() {
    const wrap = el("div", "stack");
    if (!animOpen) {
      const btn = el("button", "action", "Animate");
      btn.onclick = () => {
        animOpen = true;
        rebuild();
      };
      wrap.append(btn);
      return wrap;
    }
    wrap.append(actionBtn(state.anim.play ? "Pause" : "Play", () => {
      state.anim.play = !state.anim.play;
      rebuild();          // relabel the button; the renderer restarts the reveal from 0
    }));
    wrap.append(labeledRange("Reveal (s)", state.anim.reveal, 0.2, 12, 0.1, (v) => (state.anim.reveal = v, change())));
    wrap.append(labeledRange("Hold (s)", state.anim.hold, 0, 12, 0.1, (v) => (state.anim.hold = v, change())));
    wrap.append(labeledRange("Cell stagger", state.anim.stagger, 0, 0.85, 0.01, (v) => (state.anim.stagger = v, change())));
    wrap.append(labeledRange("FPS", state.anim.fps, 8, 60, 1, (v) => (state.anim.fps = v, change())));
    const hide = el("button", "ghost", "Hide");
    hide.onclick = () => {
      animOpen = false;
      state.anim.play = false;
      rebuild();
    };
    wrap.append(hide);
    return wrap;
  }

  function exportControls(onExport) {
    const wrap = el("div", "stack");
    const row1 = el("div", "row");
    row1.append(actionBtn("PNG", () => onExport("png")), actionBtn("PNG @2×", () => onExport("png2x")));
    const row2 = el("div", "row");
    row2.append(actionBtn("MP4", () => onExport("mp4")), actionBtn("WebM", () => onExport("webm")));
    const row3 = el("div", "row");
    row3.append(actionBtn("GIF", () => onExport("gif")));
    const status = el("div", "status");
    status.id = "export-status";
    wrap.append(row1, row2, row3, status);
    return wrap;
  }

  render();
  return { render };
}

// ---- DOM helpers --------------------------------------------------------------
function section(title, body) {
  const s = el("section", "panel-section");
  s.append(el("h2", "panel-title", title), body);
  return s;
}

function control(c, params, change) {
  if (c.type === "range")
    return labeledRange(c.label, params[c.key], c.min, c.max, c.step, (v) => (params[c.key] = v, change()));
  if (c.type === "int")
    return labeledInt(c.label, params[c.key], c.min, c.max, (v) => (params[c.key] = v, change()));
  if (c.type === "toggle")
    return checkbox(c.label, params[c.key], (v) => (params[c.key] = v, change()));
  if (c.type === "select") {
    const wrap = el("label", "field");
    wrap.append(span(c.label));
    const sel = el("select", "select");
    for (const o of c.options) sel.append(new Option(o.t, o.v));
    sel.value = params[c.key];
    sel.onchange = () => (params[c.key] = sel.value, change());
    wrap.append(sel);
    return wrap;
  }
  return el("div");
}

function labeledRange(label, value, min, max, step, onInput) {
  const wrap = el("label", "field");
  const head = el("div", "field-head");
  const val = el("span", "field-val", fmt(value));
  head.append(span(label), val);
  const input = document.createElement("input");
  input.type = "range";
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;
  input.oninput = () => {
    const v = parseFloat(input.value);
    val.textContent = fmt(v);
    onInput(v);
  };
  wrap.append(head, input);
  return wrap;
}

// integer control: label + editable number box + slider, kept in sync
function labeledInt(label, value, min, max, onChange) {
  const wrap = el("label", "field");
  const head = el("div", "field-head");
  const box = document.createElement("input");
  box.type = "number";
  box.className = "num numval";
  box.min = min;
  box.max = max;
  box.step = 1;
  box.value = value;
  head.append(span(label), box);
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = min;
  slider.max = max;
  slider.step = 1;
  slider.value = value;
  const commit = (v) => {
    v = Math.max(min, Math.min(max, Math.round(v || 0)));
    box.value = v;
    slider.value = v;
    onChange(v);
  };
  slider.oninput = () => commit(parseInt(slider.value, 10));
  box.oninput = () => {
    const v = parseInt(box.value, 10);
    if (!Number.isNaN(v)) {
      slider.value = Math.max(min, Math.min(max, v));
      onChange(Math.max(min, Math.min(max, v)));
    }
  };
  wrap.append(head, slider);
  return wrap;
}

function btnGroup(options, current, onPick) {
  const wrap = el("div", "btn-group");
  for (const o of options) {
    const b = el("button", "chip" + (o.v === current ? " active" : ""), o.t);
    b.onclick = () => {
      for (const c of wrap.children) c.classList.remove("active");
      b.classList.add("active");
      onPick(o.v);
    };
    wrap.append(b);
  }
  return wrap;
}

function checkbox(label, checked, onChange) {
  const wrap = el("label", "check");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.onchange = () => onChange(input.checked);
  wrap.append(input, span(label));
  return wrap;
}

function numInput(value, onChange) {
  const input = document.createElement("input");
  input.type = "number";
  input.className = "num";
  input.value = value;
  input.min = 16;
  input.max = 12000;
  input.oninput = () => onChange(Math.max(16, Math.round(+input.value || 0)));
  return input;
}

function actionBtn(label, onClick) {
  const b = el("button", "action", label);
  b.onclick = onClick;
  return b;
}

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const span = (t) => el("span", null, t);
const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
