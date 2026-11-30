import { mime, v } from "@vivalence/typology";
import { ENTRY } from "./schematics.js";

export { aperture } from "./aperture/index.js";
export { harness } from "./harness.js";
export { tools } from "./tools/index.js";

export const manifest = {
  type: "asset",
  slug: "editor",
  name: "Asset editor",
  version: "0.0.1",
  description:
    "The composition editor of the vega domain: a tree of every root asset and its uses, marked kept, stale or never rendered; a viewer over a stage the subject's recipe picks — " +
    "a FRAMED asset's timeline, a GRAPHED asset's LiteGraph canvas, any other asset's takes; and an inspector whose form is the domain's schematic. " +
    "Opening a use descends into its asset, spawning opens it in a new buffer, the breadcrumb ascends. A lens — a cut and its upto — folds that cut's decisions into what is shown; a save writes each field at its owner: the decision that replaces it under the lens, else the literal.",
  traits: ["SURFACED", "EXPOSED", "HARNESS", "TOOLING", "CONVERSATION"],
};

export const buffer = v.buffer({
  data: {
    subject: v.string().optional().desc('The asset in view; its recipe picks the stage: FRAMED a timeline, GRAPHED a graph, any other its takes. Example: "dawn"'),
    trail: v.array(v.string()).optional().desc('The assets descended through to the subject, outermost first; the breadcrumb ascends it. Example: ["harbour"]'),
    cut: v.string().optional().desc('The lens: the cut whose decisions are folded into what is shown; absent, the literals as they stand. Example: "harbour-cut"'),
    upto: v.integer({ minimum: 0 }).optional().desc("The lens: how many of the cut's decisions are folded; absent, all. Example: 1"),
    selected: v.array(v.string()).optional().desc('The literals selected, by slug. Example: ["harbour.dawn.0"]'),
    playhead: v.integer({ minimum: 0 }).optional().desc("Frame in the subject. Example: 96"),
    canvas: v.object({ x: v.number(), y: v.number(), scale: v.number() }).optional().desc("Where the graph canvas rests. Example: { x: 0, y: 0, scale: 1 }"),
    undo: v.array(ENTRY).optional().desc("Each change, newest first; undo sends its back writes"),
    redo: v.array(ENTRY).optional()
      .desc("Each undone change, newest first; redo sends its writes again, a new change empties it"),
    tool: v.string().optional().desc('The tool open in the footer, by its command\'s name; absent, the rail. Example: "look"'),
    sheet: v.string().optional().desc('The sheet open over the stage; absent, none. Example: "add"'),
    zoom: v.number({ exclusiveMinimum: 0 }).optional()
      .desc("The timeline's scale as a factor of its fit; 1 when absent. Example: 2"),
    node: v.string().optional().desc('The graph node selected, by its id in GRAPHED.nodes. Example: "look"'),
    port: v.object({
      node: v.string().desc('The node whose port is armed. Example: "plate"'),
      port: v.string().desc('The port\'s name. Example: "take"'),
      side: v.enum(["in", "out"]).desc('Which side of the node it is on. Example: "out"'),
    }).optional().desc('The port armed for a link; absent, none. Example: { node: "plate", port: "take", side: "out" }'),
  },
});

export const surfaces = [{ slug: "vega-asset", mount: "buffer/Asset.svelte", mime: mime.dom.svelte }];
