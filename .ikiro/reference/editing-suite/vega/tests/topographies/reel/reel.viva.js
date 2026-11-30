import { Dataset } from "@vivalence/typology";

export const manifest = {
  type: "topography",
  slug: "reel",
  name: "Reel",
  description:
    "The design's reel over the freight, every asset rendered by ffmpeg alone: a 1080 by 1920 frame at 30 of three shots — the dawn, a dusk graphed over a plate, the pier — " +
    "a crossfade on the seam, two texts, a warm grade, a gull, a voice and a score; three versions as cuts, square, wide and short; and a small film of three sequences of the same shots.",
  version: "0.0.1",
  traits: ["DATASET", "FILESET"],
};

export const fileset = { path: "freight" };

export const dataset = new Dataset({ literal: "dataset/literals" });
