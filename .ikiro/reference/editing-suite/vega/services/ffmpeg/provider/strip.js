import { probe } from "./probe.js";
import { capture } from "./spawn.js";

export async function strip(engine, path, { count, height }) {
  const { seconds } = await probe(engine, path);
  engine.scratch ??= Deno.makeTempDir({ prefix: "vega-strip-" });
  const folder = await engine.scratch;
  const output = `${folder}/strip-${crypto.randomUUID()}.png`;
  await capture(engine, "binary", {
    args: [
      "-hide_banner",
      "-v",
      "error",
      "-y",
      "-i",
      path,
      "-vf",
      `fps=${count}/${seconds},tpad=stop_mode=clone:stop=${count},scale=-2:${height},tile=${count}x1`,
      "-frames:v",
      "1",
      output,
    ],
  });
  return output;
}
