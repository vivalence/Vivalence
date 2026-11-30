import { fromFileUrl } from "@std/path";
import { FONTS } from "../glyphs.js";

export const CODECS = {
  h264: {
    extension: "mp4",
    type: "video/mp4",
    picture: ["-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p"],
    sound: ["-c:a", "aac", "-b:a", "192k"],
    container: ["-movflags", "+faststart"],
  },
  hevc: {
    extension: "mp4",
    type: "video/mp4",
    picture: ["-c:v", "libx265", "-preset", "fast", "-x265-params", "log-level=error", "-tag:v", "hvc1", "-pix_fmt", "yuv420p"],
    sound: ["-c:a", "aac", "-b:a", "192k"],
    container: ["-movflags", "+faststart"],
  },
  prores: {
    extension: "mov",
    type: "video/quicktime",
    picture: ["-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le"],
    sound: ["-c:a", "pcm_s16le"],
    container: [],
  },
  alpha: {
    extension: "mov",
    type: "video/quicktime",
    picture: ["-c:v", "png", "-pix_fmt", "rgba"],
    sound: [],
    container: [],
  },
};

export const TEMPOS = (speed) =>
  speed < 0.5 ? [0.5, ...TEMPOS(speed / 0.5)] : speed > 2 ? [2, ...TEMPOS(speed / 2)] : [speed];

export const rastered = async (job, name, pieces) => {
  const written = [];
  for (const [index, piece] of pieces.entries()) {
    const path = job.scratch(`${name}.${index}.png`);
    await Deno.writeFile(path, await job.providers.ffmpeg.raster(piece.svg, { fonts: fromFileUrl(FONTS) }));
    written.push({ at: piece.at, path });
  }
  return written;
};
