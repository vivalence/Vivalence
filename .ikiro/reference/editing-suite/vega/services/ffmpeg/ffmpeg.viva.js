export { provider } from "./provider/index.js";
export { statics } from "./statics.js";

export const manifest = {
  type: "service",
  slug: "ffmpeg",
  name: "ffmpeg",
  description:
    "The host's ffmpeg, ffprobe and rsvg-convert behind one provider — probe, run (with progress, pause, stop), raster, strip, peaks, holds. " +
    "Each program is a static; a missing one is a sentence at the first call that needs it, never a boot failure.",
  version: "0.1.0",
  traits: [],
};
