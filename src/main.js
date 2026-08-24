import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./styles.css";
import { Renderer } from "./render/renderer.js";
import { buildControls } from "./ui/controls.js";
import { state, subscribe, scene } from "./state.js";
import { exportPng } from "./export/image.js";
import { exportGif } from "./export/gif.js";
import { exportWebm } from "./export/video.js";

const canvas = document.getElementById("stage");
const renderer = new Renderer(canvas);

function apply() {
  renderer.setScene(scene());
}
apply();
renderer.start();
subscribe(apply);

const controls = buildControls(document.getElementById("controls"), { onExport });

// The reveal plays once and stops; clear `play` so the button flips back to Play
// and a second press replays it from the start.
renderer.onEnd = () => {
  if (!state.anim.play) return;
  state.anim.play = false;
  apply();
  controls.render();
};

// keep preview fitted to the window
const ro = new ResizeObserver(() => renderer.layout());
ro.observe(canvas.parentElement);
window.addEventListener("resize", () => renderer.layout());

function status(msg) {
  const s = document.getElementById("export-status");
  if (s) s.textContent = msg || "";
}

async function onExport(kind) {
  const wasPlaying = state.anim.play;
  try {
    if (kind === "png") {
      status("Rendering PNG…");
      await exportPng(renderer, { supersample: 2 });
      status("Saved PNG ✓");
    } else if (kind === "png2x") {
      status("Rendering PNG @2×…");
      await exportPng(renderer, { mult: 2, supersample: 2, filename: undefined });
      status("Saved PNG @2× ✓");
    } else if (kind === "gif") {
      // exports drive their own clock, but the symbols only draw a partial reveal
      // while `play` is set — turn it on for the render, restored in `finally`
      state.anim.play = true;
      apply();
      status("Encoding GIF…");
      await exportGif(renderer, {
        fps: Math.min(30, state.anim.fps),
        onProgress: (p) => status(`Encoding GIF… ${Math.round(p * 100)}%`),
      });
      status("Saved GIF ✓");
    } else if (kind === "webm" || kind === "mp4") {
      state.anim.play = true;
      apply();
      const label = kind === "mp4" ? "MP4" : "WebM";
      status(`Recording ${label}…`);
      await exportWebm(renderer, {
        fps: state.anim.fps,
        prefer: kind,
        onProgress: (p) => status(`Recording ${label}… ${Math.round(p * 100)}%`),
      });
      status(`Saved ${label} ✓`);
    }
  } catch (err) {
    console.error(err);
    status("Export failed: " + err.message);
  } finally {
    state.anim.play = wasPlaying;
    apply();
    controls.render();
  }
}
