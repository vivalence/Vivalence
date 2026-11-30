import { start, tail } from "./spawn.js";

export async function run(engine, job, { progress = () => {}, signal = new AbortController().signal } = {}) {
  signal.throwIfAborted();
  const scratch = await Deno.makeTempDir({ prefix: "vega-ffmpeg-" });
  const output = typeof job.output === "string" ? { path: job.output, options: [] } : job.output;
  let child = null;
  let exited = false;
  const stop = () => {
    child.kill("SIGCONT");
    child.kill("SIGTERM");
  };

  try {
    if (typeof job.graph === "string") await Deno.writeTextFile(`${scratch}/graph.txt`, job.graph);

    child = start(engine, "binary", {
      args: [
        "-hide_banner",
        "-nostats",
        "-y",
        "-progress",
        "pipe:1",
        "-stats_period",
        "0.1",
        ...job.inputs.flatMap((input) => {
          const { path, options = [] } = typeof input === "string" ? { path: input } : input;
          return [...options, "-i", path];
        }),
        ...(typeof job.graph === "string" ? ["-/filter_complex", `${scratch}/graph.txt`] : []),
        ...job.maps.flatMap((map) => ["-map", map]),
        ...(output.options ?? []),
        output.path,
      ],
    });
    engine.running.add(child);
    signal.addEventListener("abort", stop);

    let last = 0;
    const reading = (async () => {
      let held = "";
      for await (const chunk of child.stdout.pipeThrough(new TextDecoderStream())) {
        held += chunk;
        const parts = held.split("\n");
        held = parts.pop();
        for (const part of parts) {
          const [key, value] = part.split("=");
          const fraction = Math.min(1, Number(value) / 1_000_000 / job.seconds);
          if (key === "out_time_us" && fraction > last) {
            last = fraction;
            progress(fraction);
          }
        }
      }
    })();
    const complaint = (async () => {
      let text = "";
      for await (const chunk of child.stderr.pipeThrough(new TextDecoderStream())) text = (text + chunk).slice(-4000);
      return text;
    })();

    const status = await child.status;
    exited = true;
    await reading;
    const stderr = await complaint;
    signal.throwIfAborted();
    if (!status.success) throw new Error(`[ffmpeg] exited ${status.code}: ${tail(stderr)}`);
    if (last < 1) progress(1);
    return { path: output.path };
  } finally {
    signal.removeEventListener("abort", stop);
    if (child !== null) {
      engine.running.delete(child);
      if (!exited) {
        child.kill("SIGKILL");
        await child.status;
      }
    }
    await Deno.remove(scratch, { recursive: true });
  }
}
