import { v } from "@vivalence/typology";
import { FACES, steps, STYLES } from "../glyphs.js";
import { adjusted, blended, composed, LOOKS } from "../looks.js";

export const GENERATORS = {
  title: {
    input: v.object({
      text: v.string().desc("What it says; a new line breaks it").example("Shot once"),
      style: v.enum(Object.keys(STYLES)).example("meme"),
      face: v.enum(Object.keys(FACES)).optional().desc("Over the style's own face").example("anton"),
      size: v.number({ exclusiveMinimum: 0 }).optional().desc("A fraction of the frame's shorter side").example(0.11),
      fill: v.string().optional().desc("A CSS colour").example("white"),
      stroke: v.union([
        v.object({ colour: v.string().example("black"), width: v.number({ minimum: 0 }).desc("In em").example(0.16) }),
        v.null(),
      ]).optional(),
      shadow: v.union([
        v.object({
          colour: v.string().example("black"),
          x: v.number().desc("In em").example(0),
          y: v.number().desc("In em").example(0.04),
          opacity: v.number({ minimum: 0, maximum: 1 }).example(0.5),
        }),
        v.null(),
      ]).optional(),
      align: v.enum(["left", "centre", "right"]).optional().example("centre"),
    }, { additionalProperties: false }),
    box: { width: 1080, height: 1920, rate: 30, frames: 90 },
    drawn: (params, box, frames) => steps(params, box, frames),
  },
};

export const OPS = {
  "op.crossfade": {
    input: v.object({
      kind: v.enum(["fade", "dissolve", "wipeleft", "wiperight", "slideleft", "slideright", "circleopen", "fadeblack", "fadewhite", "pixelize"])
        .default("fade").optional().desc("How the later picture comes in").example("dissolve"),
      curve: v.enum(["linear", "exp", "log", "sine"]).default("linear").optional().desc("How the two sounds trade").example("exp"),
    }, { additionalProperties: false }),
    joins: v.array(v.string(), { minItems: 2, maxItems: 2 }),
    curves: { linear: "tri", exp: "exp", log: "log", sine: "qsin" },
    crossed: (params, offset, duration) => `xfade=transition=${params.kind}:duration=${duration}:offset=${offset}`,
  },
  "op.grade": {
    input: v.object({
      filter: v.enum(Object.keys(LOOKS)).default("none").optional().example("warm"),
      amount: v.number({ minimum: 0, maximum: 1 }).default(1).optional().desc("0 the picture as it came, 1 the look whole").example(0.6),
      saturation: v.number({ minimum: 0, maximum: 2 }).default(1).optional().example(1.2),
      contrast: v.number({ minimum: 0, maximum: 2 }).default(1).optional().example(1.1),
      brightness: v.number({ minimum: -1, maximum: 1 }).default(0).optional().example(0.02),
    }, { additionalProperties: false }),
    joins: v.array(v.string(), { minItems: 1 }),
    graded: (params) => blended(composed(LOOKS[params.filter], adjusted(params)), params.amount),
  },
  "op.mask": {
    input: v.object({
      shape: v.enum(["ellipse", "rect"]).default("ellipse").optional().example("ellipse"),
      x: v.number({ minimum: 0, maximum: 1 }).default(0.5).optional().desc("Its centre across the picture").example(0.5),
      y: v.number({ minimum: 0, maximum: 1 }).default(0.5).optional().desc("Its centre down the picture").example(0.5),
      width: v.number({ exclusiveMinimum: 0, maximum: 2 }).default(0.8).optional().desc("A fraction of the picture's width").example(0.8),
      height: v.number({ exclusiveMinimum: 0, maximum: 2 }).default(0.8).optional().desc("A fraction of the picture's height").example(0.8),
      feather: v.number({ minimum: 0, maximum: 0.5 }).default(0.05).optional().desc("A fraction of the picture's shorter side").example(0.05),
      invert: v.boolean().default(false).optional().desc("true keeps what lies outside the shape").example(false),
    }, { additionalProperties: false }),
    joins: v.array(v.string(), { minItems: 1, maxItems: 1 }),
    drawn: (params, box) =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}">` +
      `<filter id="feather" x="-50%" y="-50%" width="200%" height="200%">` +
      `<feGaussianBlur stdDeviation="${params.feather * Math.min(box.width, box.height)}"/></filter>` +
      `<rect width="${box.width}" height="${box.height}" fill="${params.invert ? "white" : "black"}"/>` +
      {
        ellipse: `<ellipse cx="${params.x * box.width}" cy="${params.y * box.height}" ` +
          `rx="${(params.width * box.width) / 2}" ry="${(params.height * box.height) / 2}"`,
        rect: `<rect x="${(params.x - params.width / 2) * box.width}" y="${(params.y - params.height / 2) * box.height}" ` +
          `width="${params.width * box.width}" height="${params.height * box.height}"`,
      }[params.shape] +
      ` fill="${params.invert ? "black" : "white"}" filter="url(#feather)"/></svg>`,
  },
  "op.duck": {
    input: v.object({
      threshold: v.number({ exclusiveMinimum: 0, maximum: 1 }).default(0.03).optional().desc("The voice's level that presses the score").example(0.03),
      ratio: v.number({ minimum: 1, maximum: 20 }).default(8).optional().example(8),
      attack: v.number({ minimum: 0.01, maximum: 2000 }).default(20).optional().desc("Milliseconds").example(20),
      release: v.number({ minimum: 0.01, maximum: 9000 }).default(400).optional().desc("Milliseconds").example(400),
    }, { additionalProperties: false }),
    joins: v.array(v.string(), { minItems: 2, maxItems: 2 }).desc("The voice, then the score it presses"),
    ducked: (params) =>
      `sidechaincompress=threshold=${params.threshold}:ratio=${params.ratio}:attack=${params.attack}:release=${params.release}`,
  },
};
