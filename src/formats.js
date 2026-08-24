// Export size presets, grouped. Dimensions are the final pixel size; the renderer
// is resolution-independent so any of these (incl. large print) renders 1:1.

export const FORMAT_GROUPS = [
  {
    group: "Slides",
    items: [
      { id: "slide-16x9", label: "16:9 · 1920×1080", w: 1920, h: 1080 },
      { id: "slide-16x9-2x", label: "16:9 @2x · 3840×2160", w: 3840, h: 2160 },
      { id: "slide-4x3", label: "4:3 · 1600×1200", w: 1600, h: 1200 },
    ],
  },
  {
    group: "Social",
    items: [
      { id: "sq", label: "Square 1:1 · 1080", w: 1080, h: 1080 },
      { id: "portrait", label: "Portrait 4:5 · 1080×1350", w: 1080, h: 1350 },
      { id: "story", label: "Story 9:16 · 1080×1920", w: 1080, h: 1920 },
    ],
  },
  {
    group: "Banners",
    items: [
      { id: "banner-wide", label: "Wide · 2560×720", w: 2560, h: 720 },
      { id: "banner-web", label: "Web hero · 1600×500", w: 1600, h: 500 },
      { id: "banner-lb", label: "Leaderboard · 1200×628", w: 1200, h: 628 },
    ],
  },
  {
    group: "Print (300dpi)",
    items: [
      { id: "a4-land", label: "A4 landscape · 3508×2480", w: 3508, h: 2480 },
      { id: "a4-port", label: "A4 portrait · 2480×3508", w: 2480, h: 3508 },
      { id: "a3-land", label: "A3 landscape · 4961×3508", w: 4961, h: 3508 },
    ],
  },
];

export const ALL_FORMATS = FORMAT_GROUPS.flatMap((g) => g.items);
export const DEFAULT_FORMAT = "slide-16x9";

export function getFormat(id) {
  return ALL_FORMATS.find((f) => f.id === id);
}
