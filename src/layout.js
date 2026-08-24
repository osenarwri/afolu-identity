// Layout ("Pattern") turns the canvas into cells that each hold one symbol.
// Grid is a hex/brick grid: alternate rows are shifted half a cell earlier (with
// an extra bleed cell so the row still fills the frame).
export const LAYOUTS = [
  { id: "one", label: "One" },
  { id: "columns", label: "Columns" },
  { id: "rows", label: "Rows" },
  { id: "grid", label: "Grid" },
];
export const DEFAULT_LAYOUT = "one";

export function computeCells(layout, w, h, nVariants = 1) {
  const { mode, count = 6, cols = 6, gap = 0.08, margin = 0.06 } = layout;
  const cells = [];

  if (mode === "one") {
    const n = Math.max(1, nVariants);
    const m = Math.min(w, h) * margin;
    const innerW = w - 2 * m;
    const g = innerW * gap * 0.5;
    const cw = (innerW - g * (n - 1)) / n;
    for (let i = 0; i < n; i++) cells.push({ x: m + i * (cw + g), y: m, w: cw, h: h - 2 * m });
    return cells;
  }

  if (mode === "columns" || mode === "rows") {
    const n = Math.max(1, count);
    const along = mode === "columns" ? w : h;
    const cross = mode === "columns" ? h : w;
    const m = cross * margin;
    const g = (along / n) * gap;
    const size = (along - g * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const off = i * (size + g);
      if (mode === "columns") cells.push({ x: off, y: m, w: size, h: h - 2 * m, row: 0, col: i });
      else cells.push({ x: m, y: off, w: w - 2 * m, h: size, row: i, col: 0 });
    }
    return cells;
  }

  // hex grid: rows derived from cols + frame aspect so cells stay square (constant
  // structure across formats); odd rows shifted half a cell, +1 bleed cell to fill
  const rows = Math.max(1, Math.round((cols * h) / w));
  const gx = (w / cols) * gap;
  const gy = (h / rows) * gap;
  const cw = (w - gx * (cols - 1)) / cols;
  const ch = (h - gy * (rows - 1)) / rows;
  const step = cw + gx;
  for (let r = 0; r < rows; r++) {
    const odd = r % 2 === 1;
    const x0 = odd ? -step / 2 : 0;
    const n = odd ? cols + 1 : cols;
    for (let c = 0; c < n; c++) {
      cells.push({ x: x0 + c * step, y: r * (ch + gy), w: cw, h: ch, row: r, col: c });
    }
  }
  return cells;
}
