import { mime, v } from "@vivalence/typology";

export { aperture } from "./aperture/index.js";

export const manifest = {
  type: "asset",
  slug: "import",
  name: "Import",
  version: "0.0.1",
  description:
    "Bytes into the vega package and out to a browser: /receive lands a dropped or recorded file under intake/ and probes it through the ffmpeg service, /commit mints it as a SOURCED asset and keeps its take at once, /bring keeps bytes as the take of an asset this machine cannot make. " +
    "/media/:id answers a File's bytes ranged, /strip/:id and /poster/:id its frames, /peaks its wave, /fonts the package's faces.",
  traits: ["FILESINK", "SURFACED", "EXPOSED"],
};

export const statics = {
  ignore: [".DS_Store", "*.tmp"],
};

export const buffer = v.buffer({
  data: {
    jobs: v.array(v.object({ path: v.string(), asset: v.string().optional(), log: v.array(v.string()) })).optional().desc('The drops, in drop order. Example: [{ path: "pier.mp4", asset: "pier", log: ["video 4s 640x360"] }]'),
    active: v.string().optional().desc('The job whose log shows, by path. Example: "pier.mp4"'),
  },
});

export const surfaces = [{ slug: "vega-import", mount: "buffer/Import.svelte", mime: mime.dom.svelte }];
