import { worker } from "./worker.js";

export const boot = (modeDie, mode) => {
  const release = new AbortController();
  mode.worker = worker(modeDie, mode);
  if (!modeDie.providers.ffmpeg) {
    mode.stdout.log(
      "[vega] this daemon consumes no ffmpeg — " +
        "every take fails until its recipe consumes @vega/service/ffmpeg",
    );
  } else {
    modeDie.providers.ffmpeg
      .holds("libx264")
      .then((held) =>
        held || mode.stdout.log("[vega] this ffmpeg has no libx264 — every h264 take fails")
      )
      .catch((error) => mode.stdout.log(error.message));
  }
  const loop = (async () => {
    for await (const job of mode.worker.queue.drain(release.signal)) await mode.worker.work(job, release.signal);
  })();
  return async () => {
    mode.worker.stop();
    release.abort();
    await loop;
  };
};
