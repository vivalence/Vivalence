import { mime, v } from "@vivalence/typology";

export { aperture } from "./aperture/index.js";
export { harness } from "./harness.js";
export { tools } from "./tools/index.js";

export const manifest = {
  type: "cut",
  slug: "player",
  name: "Cut player",
  version: "0.0.1",
  description:
    "A cut played: the subject's take at upto, its decisions as chapters — 0 the base, each chapter one more decision folded. A missing take says what is not rendered; the player writes nothing.",
  traits: ["SURFACED", "EXPOSED", "HARNESS", "TOOLING", "CONVERSATION"],
};

export const buffer = v.buffer({
  data: {
    cut: v.string().optional().desc('The cut played. Example: "harbour-cut"'),
    upto: v.integer({ minimum: 0 }).optional().desc("The chapter: how many of its decisions are folded. Example: 1"),
    playhead: v.integer({ minimum: 0 }).optional().desc("Frame in the cut's subject. Example: 96"),
  },
});

export const surfaces = [{ slug: "vega-player", mount: "buffer/Player.svelte", mime: mime.dom.svelte }];
