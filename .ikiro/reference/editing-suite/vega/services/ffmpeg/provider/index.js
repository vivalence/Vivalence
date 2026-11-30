import { holds } from "./holds.js";
import { peaks } from "./peaks.js";
import { probe } from "./probe.js";
import { raster } from "./raster.js";
import { run } from "./run.js";
import { strip } from "./strip.js";
import { statics } from "../statics.js";

export function provider(service) {
  const engine = {
    ...statics,
    ...service.statics,
    running: new Set(),
    scratch: null,
    names: null,
  };

  return {
    probe: (path) => probe(engine, path),
    run: (job, control) => run(engine, job, control),
    pause: () => engine.running.forEach((child) => child.kill("SIGSTOP")),
    resume: () => engine.running.forEach((child) => child.kill("SIGCONT")),
    raster: (svg, sizing) => raster(engine, svg, sizing),
    strip: (path, sizing) => strip(engine, path, sizing),
    peaks: (path, sizing) => peaks(engine, path, sizing),
    holds: (name) => holds(engine, name),
    close: async () => {
      engine.running.forEach((child) => child.kill("SIGKILL"));
      if (engine.scratch !== null) await Deno.remove(await engine.scratch, { recursive: true });
      engine.scratch = null;
    },
    about: () => ({ binary: engine.binary, probe: engine.probe, raster: engine.raster }),
  };
}
