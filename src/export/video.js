// WebM export via MediaRecorder on an offscreen canvas we drive in real time for
// exactly one loop. Records at full format resolution (capped so MediaRecorder
// stays happy on very large sizes).
import { download, sceneName } from "./image.js";

export async function exportWebm(renderer, { fps = 30, maxEdge = 1920, bitrate = 12_000_000, onProgress,
                                             prefer = "webm" } = {}) {
  const { w, h } = renderer.scene.format;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const cw = Math.max(2, Math.round(w * scale));
  const ch = Math.max(2, Math.round(h * scale));
  const duration = renderer.scene.anim.duration;

  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const mime = pickMime(prefer);
  if (!mime) {
    throw new Error(prefer === "mp4"
      ? "This browser can't record MP4 from a canvas (Chrome 126+ or Safari can). Try WebM."
      : "This browser can't record WebM/MP4 from a canvas.");
  }
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  const done = new Promise((resolve) => (rec.onstop = resolve));
  rec.start();

  const start = performance.now();
  await new Promise((resolve) => {
    const step = (now) => {
      const elapsed = (now - start) / 1000;
      const t = (elapsed / duration) % 1;
      const full = renderer.renderOffscreen(t, 1);
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(full, 0, 0, cw, ch);
      onProgress?.(Math.min(1, elapsed / duration));
      if (elapsed >= duration) return resolve();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  rec.stop();
  await done;
  const ext = mime.includes("mp4") ? "mp4" : "webm";
  download(new Blob(chunks, { type: mime }), `${sceneName(renderer)}.${ext}`);
}

// MP4 needs an explicit ask: browsers that support both report WebM first, so a
// plain search would never reach the MP4 candidates.
function pickMime(prefer = "webm") {
  const mp4 = [
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4;codecs=avc1",
    "video/mp4;codecs=h264",
    "video/mp4",
  ];
  const webm = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const list = prefer === "mp4" ? mp4 : [...webm, ...mp4];
  if (!window.MediaRecorder) return null;
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}
