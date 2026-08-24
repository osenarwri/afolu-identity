// Animated GIF export. Frames are rendered deterministically across one loop and
// encoded with gifenc. GIFs are capped to a sensible max edge to keep file size
// reasonable (they're 256-colour and balloon quickly at slide resolutions).
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import { download, sceneName } from "./image.js";

export async function exportGif(renderer, { fps = 24, maxEdge = 720, onProgress } = {}) {
  const { w, h } = renderer.scene.format;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const gw = Math.max(2, Math.round(w * scale));
  const gh = Math.max(2, Math.round(h * scale));
  const duration = renderer.scene.anim.duration;
  const frames = Math.max(1, Math.round(duration * fps));
  const delay = Math.round(1000 / fps);

  const enc = GIFEncoder();
  const tmp = document.createElement("canvas");
  tmp.width = gw;
  tmp.height = gh;
  const tctx = tmp.getContext("2d");
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = "high";

  for (let i = 0; i < frames; i++) {
    const t = i / frames;
    const full = renderer.renderOffscreen(t, 1); // render at full design size, then downscale
    tctx.clearRect(0, 0, gw, gh);
    tctx.drawImage(full, 0, 0, gw, gh);
    const { data } = tctx.getImageData(0, 0, gw, gh);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    enc.writeFrame(index, gw, gh, { palette, delay });
    onProgress?.((i + 1) / frames);
    await raf();
  }
  enc.finish();
  const blob = new Blob([enc.bytes()], { type: "image/gif" });
  download(blob, `${sceneName(renderer)}.gif`);
}

const raf = () => new Promise((r) => requestAnimationFrame(r));
