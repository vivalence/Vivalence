export { aperture } from "./aperture/index.js";
export { boot } from "./boot.js";

export const manifest = {
  type: "asset",
  slug: "render",
  name: "Render",
  version: "0.0.1",
  description:
    "The worker that makes takes: /enqueue queues every take an asset's plan does not keep, inputs first, under a cut's decisions when one is given, for the user who asked; the boot drains the queue one job at a time, each in a scope of its own, runs the asset's recipe through the domain's executor, lands its bytes as a File and keeps the take as a TAKEN note on the asset. " +
    "A job whose stamp moved before its turn fails with a sentence; a stamp already taken is never rendered twice. /progress streams each job's state, /pause /resume /stop hold, free and empty it, /nodes answers a graph's nodes with their marks. /sourced keeps the take of every sourced asset a plan reaches at once, with no job. HARNESS is for the picture faculty a HALLUCINATED recipe calls.",
  traits: ["BOOTED", "EXPOSED", "HARNESS"],
};
