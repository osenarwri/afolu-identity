// PNG export at full format resolution (optionally supersampled for extra-crisp
// line art, then downscaled with high-quality smoothing).
export async function exportPng(renderer, { mult = 1, supersample = 1, filename }) {
  const src = renderer.renderOffscreen(renderer.t, mult * supersample);
  let out = src;
  if (supersample > 1) {
    const { w, h } = renderer.scene.format;
    out = document.createElement("canvas");
    out.width = Math.round(w * mult);
    out.height = Math.round(h * mult);
    const ctx = out.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, out.width, out.height);
  }
  const blob = await new Promise((res) => out.toBlob(res, "image/png"));
  download(blob, filename || `${sceneName(renderer)}.png`);
}

export function sceneName(renderer) {
  return renderer.scene.name || "afolu-identity";
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
