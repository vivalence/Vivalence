import { mime, v } from "@vivalence/typology";

export { aperture } from "./aperture/index.js";
export { harness } from "./harness.js";
export { tools } from "./tools/index.js";

export const manifest = {
  type: "cut",
  slug: "editor",
  name: "Cut editor",
  version: "0.0.1",
  description:
    "The decision editor of the vega domain: a cut's decisions in sections with the upto line between them, each held on or off; a viewer of the subject at upto from kept takes, c held flips to compare; " +
    "what the decision at upto touches and what it costs, by recipe; and an inspector showing each field a decision replaces, the base over the decided. Composition is edited in @vega/asset/editor.",
  traits: ["SURFACED", "EXPOSED", "HARNESS", "TOOLING", "CONVERSATION"],
};

export const buffer = v.buffer({
  data: {
    cut: v.string().optional().desc('The cut in view. Example: "harbour-cut"'),
    upto: v.integer({ minimum: 0 }).optional().desc("How many of its decisions are folded. Example: 1"),
    compare: v.integer({ minimum: 0 }).optional().desc("The upto the viewer flips to while c is held. Example: 0"),
    selected: v.array(v.string()).optional().desc('The decisions selected, by slug. Example: ["recast-mara"]'),
    draft: v.record(v.string(), v.any()).optional().desc('The decision being written, unsaved. Example: { target: "mara" }'),
    playhead: v.integer({ minimum: 0 }).optional().desc("Frame in the cut's subject. Example: 96"),
  },
});

export const surfaces = [{ slug: "vega-cut", mount: "buffer/Cut.svelte", mime: mime.dom.svelte }];
