import { atom } from "nanostores";
import { promise, Queue } from "@vivalence/typology";
import { rendered } from "./rendered.js";

export const WAITING = ["queued", "running", "paused"];

export const worker = (modeDie, mode) => {
  const $jobs = atom({});
  const queue = new Queue();
  const gate = promise.waiter();
  const held = { paused: false, running: null };

  const write = (stamp, patch) => {
    if (Object.hasOwn($jobs.get(), stamp)) $jobs.set({ ...$jobs.get(), [stamp]: { ...$jobs.get()[stamp], ...patch } });
  };
  const forget = (gone) =>
    $jobs.set(Object.fromEntries(Object.entries($jobs.get()).filter(([stamp]) => !gone.includes(stamp))));
  const waits = (stamp) => Object.hasOwn($jobs.get(), stamp) && WAITING.includes($jobs.get()[stamp].state);

  return {
    $jobs,
    queue,

    get jobs() {
      return $jobs.get();
    },

    get paused() {
      return held.paused;
    },

    status() {
      return { paused: held.paused, jobs: Object.entries($jobs.get()).map(([stamp, job]) => ({ stamp, ...job })) };
    },

    enqueue(missed, asker) {
      forget(Object.entries($jobs.get()).filter(([, job]) => job.state === "kept").map(([stamp]) => stamp));
      const queued = missed.filter((one) => !waits(one.stamp));
      for (const one of queued) {
        $jobs.set({ ...$jobs.get(), [one.stamp]: { asset: one.asset, state: "queued", fraction: 0, user: asker.user } });
        queue.enqueue({ asset: one.asset, stamp: one.stamp, lens: asker.lens, user: asker.user, thread: asker.thread });
      }
      return queued.map((one) => ({ asset: one.asset, stamp: one.stamp }));
    },

    pause() {
      held.paused = true;
      if (held.running === null) return;
      modeDie.providers.ffmpeg.pause();
      write(held.running.stamp, { state: "paused" });
    },

    resume() {
      held.paused = false;
      gate.wake();
      if (held.running === null) return;
      modeDie.providers.ffmpeg.resume();
      write(held.running.stamp, { state: "running" });
    },

    stop() {
      const gone = Object.entries($jobs.get()).filter(([, job]) => WAITING.includes(job.state)).map(([stamp]) => stamp);
      queue.flush();
      held.paused = false;
      gate.wake();
      if (held.running !== null) held.running.controller.abort();
      forget(gone);
      return gone;
    },

    async work(job, release) {
      while (held.paused && !release.aborted) await gate.wait(release);
      if (release.aborted || !waits(job.stamp)) return;
      const controller = new AbortController();
      held.running = { stamp: job.stamp, controller };
      write(job.stamp, { state: "running" });
      try {
        const outcome = await rendered(modeDie, mode, job, {
          waits,
          signal: controller.signal,
          progress: (fraction, node) => write(job.stamp, { state: held.paused ? "paused" : "running", fraction, node }),
        });
        if (outcome === "waits") queue.enqueue(job);
        write(job.stamp, outcome === "waits" ? { state: "queued" } : { state: "kept", fraction: 1, node: undefined });
      } catch (error) {
        if (controller.signal.aborted) forget([job.stamp]);
        else write(job.stamp, { state: "failed", sentence: error.message, node: undefined });
      } finally {
        held.running = null;
      }
    },
  };
};
