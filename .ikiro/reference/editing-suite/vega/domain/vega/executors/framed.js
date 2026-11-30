import * as fold from "../fold.js";
import { LANES } from "../schematics.js";
import { STYLES } from "../glyphs.js";
import { filter } from "../looks.js";
import { GENERATORS, OPS } from "../generators/index.js";
import { CODECS, rastered, TEMPOS } from "./ffmpeg.js";

export const KINDS = [
  [(entry) => entry.joins !== null, "op"],
  [(entry) => entry.ref.traits.includes("PARAMETRIC") && Object.hasOwn(GENERATORS, entry.ref.trait.PARAMETRIC.generator), "text"],
  [(entry) => entry.lane === "sound", "sound"],
  [() => true, "picture"],
];

export const laid = (world, slug) =>
  fold.timed(world, slug).filter((one) => one.live).map((one) => {
    const held = fold.placed(world[one.use]);
    const entry = {
      ...one,
      held,
      ref: world[held.ref],
      lane: fold.lane(held.track),
      joins: world[one.use].traits.includes("JOINED") ? world[one.use].trait.JOINED.joins : null,
    };
    const kind = KINDS.find(([test]) => test(entry))[1];
    if (kind === "text") return { ...entry, kind, params: entry.ref.trait.PARAMETRIC.params };
    if (kind !== "op") return { ...entry, kind };
    const generator = entry.ref.trait.PARAMETRIC.generator;
    const params = OPS[generator].input.fill({ ...entry.ref.trait.PARAMETRIC.params, ...held.params });
    return { ...entry, kind, generator, op: OPS[generator], params };
  });

export const fitted = (take, crop, frame) => {
  const width = take.width * crop.width;
  const height = take.height * crop.height;
  const fit = Math.min(frame.width / width, frame.height / height);
  return { width: fold.even(width * fit), height: fold.even(height * fit) };
};

export const curve = (keys, name, absent, frame) => {
  if (!Object.hasOwn(keys, name) || !keys[name].length) return `${absent}`;
  const sorted = keys[name].toSorted((one, other) => one.at - other.at);
  return sorted.slice(1).reduce(
    (expression, key, index) =>
      `${expression}+(${fold.keyed(keys, name, key.at, absent) - fold.keyed(keys, name, sorted[index].at, absent)})` +
      `*clip((${frame}-${sorted[index].at})/${Math.max(1, key.at - sorted[index].at)},0,1)`,
    `${fold.keyed(keys, name, sorted[0].at, absent)}`,
  );
};

export const commands = (frames, rate) =>
  `sendcmd=c='${
    frames.map(({ frame, settings }) =>
      `${Math.max(0, (frame - 0.5) / rate).toFixed(4)} ${settings.map((setting) => setting.join(" ")).join(", ")}`
    ).join(";")
  }'`;

export const graph = (frame, entries, takes, drawn, masks) => {
  const rate = frame.rate;
  const length = Math.max(...entries.map((entry) => entry.at + entry.duration));
  const inputs = [];
  const filters = [];
  const counter = { count: 0 };
  const input = (path, options) => inputs.push({ path, options }) - 1;
  const label = (stem) => `${stem}${counter.count++}`;
  const piped = (sources, parts) => {
    const to = label("s");
    filters.push(`${sources.map((source) => `[${source}]`).join("")}${parts.join(",")}[${to}]`);
    return to;
  };
  const ops = entries.filter((entry) => entry.kind === "op");
  const joining = (entry, generator) => ops.filter((one) => one.generator === generator && one.joins.includes(entry.held.name));
  const windowed = (entry, op) => {
    const shift = entry.at - op.at;
    return { shift, start: Math.max(0, -shift), end: Math.min(entry.duration, op.duration - shift) };
  };

  for (const op of ops.filter((one) => one.generator !== "op.grade" && Object.keys(one.held.keys).length)) {
    throw new Error(`[vega] "${op.use}" keys ${Object.keys(op.held.keys).join(", ")} — the render reads a keyed param of op.grade only`);
  }

  const looked = (entry, grade) => {
    const { shift, start, end } = windowed(entry, grade);
    if (end <= start) return [];
    const target = `colorchannelmixer@${label("look")}`;
    const graded = (at) =>
      filter(OPS["op.grade"].graded(Object.fromEntries(
        Object.entries(grade.params).map(([name, value]) => [
          name,
          typeof value === "number" ? fold.keyed(grade.held.keys, `params.${name}`, at + shift, value) : value,
        ]),
      )));
    const gains = (at) => graded(at).split("colorchannelmixer=")[1].split(":").map((gain) => [target, ...gain.split("=")]);
    const frames = Object.keys(grade.held.keys).length ? [...Array(end - start).keys()].map((index) => start + index) : [];
    return [
      ...(frames.length ? [commands(frames.map((at) => ({ frame: at, settings: gains(at) })), rate)] : []),
      `${graded(start).replace("colorchannelmixer=", `${target}=`)}:enable='between(t,${start / rate},${(end - 0.5) / rate})'`,
    ];
  };

  const masked = (stream, entry, mask) => {
    const { start, end } = windowed(entry, mask);
    const [picture, alpha, shape, merged] = [label("p"), label("a"), label("m"), label("n")];
    filters.push(`[${stream}]split[${picture}][${alpha}]`);
    filters.push(`[${input(masks[mask.use], [])}:v]format=gray[${shape}]`);
    filters.push(`[${alpha}]alphaextract[${merged}]`);
    const multiplied = piped([merged, shape], [`blend=all_mode=multiply:enable='between(t,${start / rate},${(end - 0.5) / rate})'`]);
    return piped([picture, multiplied], ["alphamerge"]);
  };

  const posed = (stream, entry, style) => {
    const held = entry.held;
    const keys = held.keys;
    const opacity = (at) => style.opacity * fold.keyed(keys, "pose.opacity", at, held.pose.opacity);
    const target = `colorchannelmixer@${label("opacity")}`;
    const ats = Object.hasOwn(keys, "pose.opacity") ? keys["pose.opacity"].map((key) => key.at) : [];
    const frames = ats.length
      ? [...Array(Math.min(entry.duration - 1, Math.max(...ats)) - Math.min(...ats) + 1).keys()].map((index) => Math.min(...ats) + index)
      : [];
    const x = `(${style.x - 0.5}+${curve(keys, "pose.x", held.pose.x, "in")})`;
    const y = `(${style.y - 0.5}+${curve(keys, "pose.y", held.pose.y, "in")})`;
    const scale = `(${style.scale}*(${curve(keys, "pose.scale", held.pose.scale, "in")}))`;
    const turn = `((${style.turn}+${curve(keys, "pose.turn", held.pose.turn, "in")})*PI/180)`;
    const resting = [x, y, scale, turn].join() === ["(0+0.5)", "(0+0.5)", "(1*(1))", "((0+0)*PI/180)"].join();
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([across, down], index) => {
      const [dx, dy] = [(across * (frame.width + 4)) / 2, (down * (frame.height + 4)) / 2];
      return `x${index}='2+${frame.width}*${x}+${scale}*(${dx}*cos(${turn})-(${dy})*sin(${turn}))':` +
        `y${index}='2+${frame.height}*${y}+${scale}*(${dx}*sin(${turn})+(${dy})*cos(${turn}))'`;
    });
    return piped([stream], [
      ...(frames.length ? [commands(frames.map((at) => ({ frame: at, settings: [[target, "aa", opacity(at)]] })), rate)] : []),
      ...(frames.length || opacity(0) !== 1 ? [`${target}=aa=${opacity(0)}`] : []),
      ...(resting ? [`pad=${frame.width}:${frame.height}:(ow-iw)/2:(oh-ih)/2:color=black@0`] : [
        `pad=${frame.width + 4}:${frame.height + 4}:(ow-iw)/2:(oh-ih)/2:color=black@0`,
        `perspective=${corners.join(":")}:sense=destination:eval=frame`,
        `crop=${frame.width}:${frame.height}:2:2`,
      ]),
    ]);
  };

  const pictured = (entry) => {
    const held = entry.held;
    const take = takes[held.ref];
    if (!take.width) throw new Error(`[vega] "${entry.use}" lies on ${held.track}, and the take of "${held.ref}" holds no picture`);
    const still = take.seconds === 0;
    const size = fitted(take, held.crop, frame);
    const whole = held.crop.x === 0 && held.crop.y === 0 && held.crop.width === 1 && held.crop.height === 1;
    const source = `${input(take.path, still ? ["-loop", "1", "-framerate", `${rate}`] : [])}:v`;
    const stream = piped([source], [
      still
        ? `trim=duration=${held.span.duration / rate}`
        : `trim=start=${held.span.start / rate}:duration=${held.span.duration / rate}`,
      "setpts=PTS-STARTPTS",
      ...(held.reversed ? ["reverse"] : []),
      ...(held.speed === 1 ? [] : [`setpts=PTS/${held.speed}`]),
      `fps=${rate}`,
      ...(whole ? [] : [
        `crop=${Math.round(take.width * held.crop.width)}:${Math.round(take.height * held.crop.height)}:` +
        `${Math.round(take.width * held.crop.x)}:${Math.round(take.height * held.crop.y)}`,
      ]),
      `scale=${size.width}:${size.height}`,
      "setsar=1",
      ...joining(entry, "op.grade").flatMap((grade) => looked(entry, grade)),
      "format=rgba",
    ]);
    return posed(
      joining(entry, "op.mask").reduce((masking, mask) => masked(masking, entry, mask), stream),
      entry,
      { x: 0.5, y: 0.5, scale: 1, turn: 0, opacity: 1 },
    );
  };

  const lettered = (entry) => {
    const pieces = drawn[entry.use];
    const parts = pieces.map((piece, index) =>
      piped([`${input(piece.path, ["-loop", "1", "-framerate", `${rate}`])}:v`], [
        `trim=end_frame=${(index + 1 < pieces.length ? pieces[index + 1].at : entry.duration) - piece.at}`,
        "setpts=PTS-STARTPTS",
        "format=rgba",
      ])
    );
    const joined = parts.length === 1 ? parts[0] : piped(parts, [`concat=n=${parts.length}:v=1:a=0`]);
    return posed(piped([joined], [`fps=${rate}`]), entry, STYLES[entry.params.style].pose);
  };

  const canvas = (entry) => (entry.kind === "text" ? lettered(entry) : pictured(entry));

  const crossfades = ops.filter((one) => one.generator === "op.crossfade");
  const named = (strand, name) => strand.some((entry) => entry.held.name === name);
  const strands = crossfades.reduce((held, fade) => {
    const [first, second] = fade.joins.map((name) => held.find((strand) => named(strand, name)));
    if (!first || !second || first === second) return held;
    return [...held.filter((strand) => strand !== first && strand !== second), [...first, ...second].toSorted((one, other) => one.at - other.at)];
  }, entries.filter((entry) => ["picture", "text"].includes(entry.kind)).map((entry) => [entry]));

  const placed = strands.map((strand) => {
    const crossed = strand.slice(1).reduce((stream, entry, index) => {
      const before = strand[index];
      const fade = crossfades.find((one) => one.joins.includes(before.held.name) && one.joins.includes(entry.held.name));
      const overlap = Math.min(fade.duration, before.at + before.duration - entry.at);
      if (overlap <= 0) throw new Error(`[vega] "${fade.use}" joins ${fade.joins.join(" and ")}, which do not overlap`);
      return piped([stream, canvas(entry)], [fade.op.crossed(fade.params, (entry.at - strand[0].at) / rate, overlap / rate)]);
    }, canvas(strand[0]));
    const end = Math.max(...strand.map((entry) => entry.at + entry.duration));
    const blend = strand[0].held.pose.blend;
    return {
      first: strand[0],
      blend,
      stream: piped([crossed], [
        blend === "normal"
          ? `setpts=PTS+${strand[0].at / rate}/TB`
          : `tpad=start_duration=${strand[0].at / rate}:stop_duration=${(length - end) / rate}:color=black@0`,
      ]),
    };
  });

  const rank = (entry) => [
    LANES.findIndex(([pattern]) => new RegExp(`^${pattern}$`).test(entry.held.track)),
    Number(entry.held.track.replace(/\D/g, "")),
    entry.at,
  ];
  const ordered = (one, other) => rank(one.first).map((value, index) => value - rank(other.first)[index]).find((step) => step !== 0) ?? 0;

  filters.push(`color=c=black:s=${frame.width}x${frame.height}:r=${rate}:d=${length / rate},format=rgba[base]`);
  const stacked = placed.toSorted(ordered).reduce((below, unit) => {
    if (unit.blend === "normal") return piped([below, unit.stream], ["overlay=eof_action=pass:format=auto"]);
    const [under, over, picture, alpha, mixed] = [label("u"), label("o"), label("p"), label("a"), label("x")];
    filters.push(`[${below}]split[${under}][${over}]`);
    filters.push(`[${unit.stream}]split[${picture}][${alpha}]`);
    filters.push(`[${over}][${picture}]blend=all_mode=${unit.blend}[${mixed}]`);
    const matte = piped([alpha], ["alphaextract"]);
    return piped([under, piped([mixed, matte], ["alphamerge"])], ["overlay=eof_action=pass:format=auto"]);
  }, "base");

  const sounding = entries.filter((entry) =>
    entry.kind === "sound" || (entry.kind === "picture" && takes[entry.held.ref].sounds)
  );
  const voices = new Map(sounding.map((entry) => {
    const held = entry.held;
    const seconds = entry.duration / rate;
    const fades = crossfades.filter((fade) => fade.joins.includes(held.name)).map((fade) => {
      const later = fade.joins.map((name) => entries.find((one) => one.held.name === name)).toSorted((one, other) => other.at - one.at)[0];
      return `afade=t=${later === entry ? "in" : "out"}:st=${(fade.at - entry.at) / rate}:d=${fade.duration / rate}:` +
        `curve=${fade.op.curves[fade.params.curve]}`;
    });
    return [held.name, piped([`${input(takes[held.ref].path, [])}:a`], [
      `atrim=start=${held.span.start / rate}:duration=${held.span.duration / rate}`,
      "asetpts=PTS-STARTPTS",
      ...(held.reversed ? ["areverse"] : []),
      ...(held.speed === 1 ? [] : TEMPOS(held.speed).map((tempo) => `atempo=${tempo}`)),
      "aformat=sample_rates=48000:channel_layouts=stereo",
      `volume='${curve(held.keys, "volume", held.volume, `t*${rate}`)}':eval=frame`,
      ...fades,
      `apad=whole_dur=${seconds}`,
      `atrim=duration=${seconds}`,
      `adelay=${Math.round((entry.at / rate) * 1000)}:all=1`,
    ])];
  }));

  for (const duck of ops.filter((one) => one.generator === "op.duck")) {
    const [voice, score] = duck.joins;
    if (!voices.has(voice) || !voices.has(score)) throw new Error(`[vega] "${duck.use}" joins ${duck.joins.join(" and ")} — a duck joins two sounding uses`);
    const [heard, key] = [label("v"), label("k")];
    filters.push(`[${voices.get(voice)}]asplit=2[${heard}][${key}]`);
    voices.set(voice, heard);
    voices.set(score, piped([voices.get(score), piped([key], ["apad"])], [duck.op.ducked(duck.params)]));
  }

  if (voices.size) {
    filters.push(
      `${[...voices.values()].map((voice) => `[${voice}]`).join("")}amix=inputs=${voices.size}:normalize=0:duration=longest,` +
        `apad=whole_dur=${length / rate},atrim=duration=${length / rate}[a]`,
    );
  }

  return {
    inputs,
    graph: filters.join(";\n"),
    maps: [`[${stacked}]`, ...(voices.size ? ["[a]"] : [])],
    seconds: length / rate,
  };
};

export const framed = async (job) => {
  const frame = job.literal.trait.FRAMED;
  const entries = laid(job.world, job.literal.slug);
  const drawn = {};
  for (const entry of entries.filter((one) => one.kind === "text")) {
    drawn[entry.use] = await rastered(job, entry.use, GENERATORS.title.drawn(entry.params, frame, entry.duration));
  }
  const masks = {};
  for (const mask of entries.filter((one) => one.generator === "op.mask")) {
    const joined = entries.find((one) => one.held.name === mask.joins[0]);
    if (!joined || joined.kind !== "picture") throw new Error(`[vega] "${mask.use}" joins "${mask.joins[0]}" — a mask joins a live picture`);
    const size = fitted(job.takes[joined.held.ref], joined.held.crop, frame);
    [{ path: masks[mask.use] }] = await rastered(job, mask.use, [{ at: 0, svg: mask.op.drawn(mask.params, size) }]);
  }
  const codec = CODECS[frame.codec ?? "h264"];
  const path = job.scratch(`${job.literal.slug}.${codec.extension}`);
  const run = graph(frame, entries, job.takes, drawn, masks);
  await job.providers.ffmpeg.run({
    ...run,
    output: { path, options: [...codec.picture, ...(run.maps.length > 1 ? codec.sound : []), ...codec.container] },
  }, { progress: (fraction) => job.progress(fraction, `rendering ${job.literal.slug}`), signal: job.signal });
  return { path, type: codec.type };
};
