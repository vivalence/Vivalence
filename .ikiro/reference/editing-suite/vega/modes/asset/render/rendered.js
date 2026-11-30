import { join } from "@std/path";
import paladin from "@vivalence/paladin";

export const facts = (probed) =>
  probed.pictures
    ? { seconds: probed.seconds, rate: probed.rate, width: probed.width, height: probed.height, sounds: probed.sounds }
    : { seconds: probed.seconds, sounds: probed.sounds };

export const resolved = async (modeDie, take) => {
  if (!take.id) throw new Error(`[vega] the take ${take.stamp} of "${take.asset}" names no File — render it again`);
  const file = await modeDie.entities.file.findOneOrFail({ id: take.id }, { filters: false });
  return {
    path: file.mount,
    seconds: take.seconds,
    rate: take.rate,
    width: take.width,
    height: take.height,
    sounds: take.sounds,
  };
};

export const landed = async (modeDie, mode, job, answer) => {
  if (Object.hasOwn(answer, "file")) {
    const named = await modeDie.entities.file.findOneOrFail({ id: answer.file }, { filters: false });
    return { file: named.path, id: named.id, ...facts(await modeDie.providers.ffmpeg.probe(named.mount)) };
  }
  const opened = await Deno.open(answer.path);
  const written = await paladin.write.stream(
    mode.mountpoint,
    { path: `takes/${job.asset}-${job.stamp}`, mime: answer.type },
    opened.readable,
  );
  const file = await modeDie.entities.file.upload({ ...written, mode: mode.id, user: job.user });
  return { file: written.path, id: file.id, ...facts(await modeDie.providers.ffmpeg.probe(written.mount)) };
};

export const rendered = (modeDie, mode, job, control) =>
  modeDie.datamap.shard.scope(async () => {
    modeDie.entities.em.setFilterParams("daemon", { daemon: mode.entity.daemon });
    modeDie.entities.em.setFilterParams("user", { user: job.user });
    const fold = modeDie.domain.fold;
    const world = fold.fold(await modeDie.entities.literal.world(), job.lens);
    const takes = await modeDie.entities.note.takes();
    const plan = await fold.plan(world, takes, job.asset);
    const asked = plan.at(-1);
    if (asked.stamp !== job.stamp)
      throw new Error(`[vega] "${job.asset}" is now stamped ${asked.stamp}, not ${job.stamp} — its plan moved; render it again`);
    if (asked.mark === "kept") return "kept";
    if (!modeDie.providers.ffmpeg)
      throw new Error("[vega] this daemon consumes no ffmpeg — its recipe consumes @vega/service/ffmpeg as ffmpeg");

    const inputs = {};
    for (const input of fold.inputs(world, job.asset)) {
      const entry = plan.find((one) => one.asset === input);
      if (entry.mark === "kept") inputs[input] = await resolved(modeDie, takes.find((take) => take.stamp === entry.stamp));
      else if (control.waits(entry.stamp)) return "waits";
      else throw new Error(`[vega] "${input}" has no take of ${entry.stamp} — "${job.asset}" is made from it`);
    }

    const recipe = fold.recipe(world[job.asset]);
    const executors = modeDie.domain.executors.EXECUTORS;
    if (!Object.hasOwn(executors, recipe)) throw new Error(`[vega] no executor makes a ${recipe} take`);
    const scratch = await Deno.makeTempDir({ prefix: "vega-take-" });
    try {
      const answer = await executors[recipe]({
        literal: world[job.asset],
        world,
        stamp: job.stamp,
        takes: inputs,
        user: job.user,
        thread: job.thread,
        entities: modeDie.entities,
        providers: modeDie.providers,
        mode,
        ported: Object.fromEntries(
          (await modeDie.entities.symbol.find({ slug: { $like: "node.%" } })).map((symbol) => [symbol.slug, symbol.trait.PORTED]),
        ),
        scratch: (name) => join(scratch, name),
        progress: control.progress,
        signal: control.signal,
      });
      control.signal.throwIfAborted();
      await modeDie.entities.note.take(
        { literal: await modeDie.entities.literal.named(job.asset), stamp: job.stamp, ...(await landed(modeDie, mode, job, answer)) },
        mode,
      );
      return "kept";
    } finally {
      await Deno.remove(scratch, { recursive: true });
    }
  });
