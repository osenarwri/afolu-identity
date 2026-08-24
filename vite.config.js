import { defineConfig } from "vite";

// base: './' keeps asset paths relative so a static build can be dropped onto
// GitHub Pages (like the sibling afolu projects) without extra config.
export default defineConfig({
  base: "./",
});
