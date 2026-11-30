import { GENERATORS } from "../generators/index.js";
import { CODECS, rastered } from "./ffmpeg.js";

export const parametric = async (job) => {
  const held = job.literal.trait.PARAMETRIC;
  if (!Object.hasOwn(GENERATORS, held.generator)) {
    throw new Error(`[vega] "${held.generator}" makes no take — one of ${Object.keys(GENERATORS).join(", ")} does`);
  }
  const generator = GENERATORS[held.generator];
  const box = generator.box;
  const pieces = await rastered(job, job.literal.slug, generator.drawn(generator.input.fill(held.params), box, box.frames));
  if (pieces.length === 1) return { path: pieces[0].path, type: "image/png" };
  const path = job.scratch(`${job.literal.slug}.${CODECS.alpha.extension}`);
  await job.providers.ffmpeg.run({
    inputs: pieces.map((piece) => ({ path: piece.path, options: ["-loop", "1", "-framerate", `${box.rate}`] })),
    graph: pieces.map((piece, index) =>
      `[${index}:v]trim=end_frame=${(index + 1 < pieces.length ? pieces[index + 1].at : box.frames) - piece.at},` +
      `setpts=PTS-STARTPTS,format=rgba[s${index}]`
    ).join(";") + `;${pieces.map((piece, index) => `[s${index}]`).join("")}concat=n=${pieces.length}:v=1:a=0[v]`,
    maps: ["[v]"],
    output: { path, options: [...CODECS.alpha.picture, ...CODECS.alpha.container] },
    seconds: box.frames / box.rate,
  }, { progress: (fraction) => job.progress(fraction, `drawing ${job.literal.slug}`), signal: job.signal });
  return { path, type: CODECS.alpha.type };
};
