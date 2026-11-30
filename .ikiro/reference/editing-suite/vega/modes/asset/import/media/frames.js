import { join } from "@std/path";

export async function still(engine, mount, count, height, output) {
  await engine.run({
    inputs: [{ path: mount, options: ["-loop", "1", "-framerate", "1"] }],
    graph: `[0:v]scale=-2:${height},tile=${count}x1[v]`,
    maps: ["[v]"],
    output: { path: output, options: ["-frames:v", "1"] },
    seconds: count,
  });
  return output;
}

export async function alpha(engine, mount) {
  const scratch = await Deno.makeTempDir({ prefix: "vega-alpha-" });
  try {
    const bytes = await Deno.readFile(await still(engine, mount, 1, 16, join(scratch, "alpha.png")));
    return bytes[25] === 4 || bytes[25] === 6;
  } finally {
    await Deno.remove(scratch, { recursive: true });
  }
}
