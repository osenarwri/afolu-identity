// Palettes lifted from the two source projects, with the semantic roles the
// symbols use (source = emission, sink = removal), matching how each project
// colours its flows.
//   earth   — afolu-introduction (wheel): cream ground, brown/gold source, teal sink.
//   purples — afolu-explorer  (totem): purple ground, pink source, teal sink.
//   grove   — the balanced diverging scale (see GROVE_SCALE below).

// The balanced green↔amber diverging scale, nine stops, neutral centre.
// The three greens are fixed brand colours; the warm arm was built to mirror
// them in CIELAB lightness and chroma, so a step on one side is the same
// perceptual size as the matching step on the other:
//
//   ring   green      warm       ΔL*    ΔC*
//     1    #658328    #ac6a29    0.1    0.2
//     2    #96bc33    #f49a34    0.1    0.0
//     3    #e3f27f    #fedb73    3.9    2.5   (sRGB caps orange chroma up here)
//     4    #f0f4cb    #fcf1c9    0.1    0.1
//
// Caveat: that symmetry costs red-green colour-blind readers the lightness cue
// they'd otherwise use to tell the arms apart (mirrored pairs sit at ΔE2000
// 1–3 under deuteranopia). Fine for decorative/identity work; for a map that
// encodes sign, run the arms at different lightness instead.
export const GROVE_SCALE = [
  "#658328", "#96bc33", "#e3f27f", "#f0f4cb", // sink / removals (deep → pale)
  "#faf8f6", //                                  neutral centre
  "#fcf1c9", "#fedb73", "#f49a34", "#ac6a29", // source / emissions (pale → deep)
];

export const PALETTES = {
  earth: {
    id: "earth",
    label: "Earth",
    bg: "#f5f1ed",
    bgAlt: "#fffdfa",
    ink: "#2a2622",
    neutral: "#c9bca8",
    stroke: "#2a2622",
    source: "#8c510a", // emissions (mineral/soil carbon loss)
    sink: "#35978f", // removals (teal)
    ramp: ["#6e3d08", "#8c510a", "#bf9942", "#7cbcb2", "#35978f"],
    sourceRamp: ["#bf9942", "#8c510a", "#6e3d08"],
    sinkRamp: ["#7cbcb2", "#35978f", "#1f6f68"],
    // stocks cubes: fill occludes with the ground, teal outline
    cubeFill: "#f5f1ed",
    cubeStroke: "#35978f",
  },
  purples: {
    id: "purples",
    label: "Purples",
    bg: "#7e3e9f",
    bgAlt: "#6a3387",
    ink: "#ffffff",
    neutral: "#9a6fb0",
    stroke: "#3fd9b4",
    source: "#ef6aa3", // emissions (pink source)
    sink: "#3fd9b4", // removals (teal sink)
    ramp: ["#5b2c76", "#7e3e9f", "#3fd9b4"],
    sourceRamp: ["#f7a9c8", "#ef6aa3", "#c23c78"],
    sinkRamp: ["#9defd8", "#3fd9b4", "#1f9e83"],
    cubeFill: "#7e3e9f",
    cubeStroke: "#3fd9b4",
  },
  grove: {
    id: "grove",
    label: "Grove",
    bg: "#faf8f6",
    bgAlt: "#f2ede5",
    ink: "#2a2622",
    neutral: "#d8d3c4",
    stroke: "#2a2622",
    source: "#f49a34", // emissions (amber)
    sink: "#96bc33", // removals (green)
    // deep source → deep sink, matching the `earth` ordering
    ramp: ["#ac6a29", "#f49a34", "#fedb73", "#f0f4cb", "#e3f27f", "#96bc33", "#658328"],
    sourceRamp: ["#fedb73", "#f49a34", "#ac6a29"],
    sinkRamp: ["#e3f27f", "#96bc33", "#658328"],
    // stocks cubes: fill occludes with the ground, outline matches `sink` so the
    // stock lines and the flux totem's negative lines read as the same green
    cubeFill: "#faf8f6",
    cubeStroke: "#96bc33",
  },
};

export const PALETTE_LIST = Object.values(PALETTES);
export const DEFAULT_PALETTE = "grove";
