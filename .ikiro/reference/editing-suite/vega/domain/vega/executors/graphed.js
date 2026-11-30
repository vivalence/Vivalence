import { extname, join } from "@std/path";
import { mime, Path } from "@vivalence/typology";
import * as fold from "../fold.js";
import * as graph from "../graph.js";
import * as looks from "../looks.js";
import { Refusal } from "../refusal.js";

export const lower = (graphed, takes, ported) =>
  Object.fromEntries(
    Object.entries(graphed.nodes)
      .filter(([, node]) => node.type !== "node.text")
      .map(([id, node]) => [
        id,
        {
          class_type: node.type === "node.asset" ? "LoadImage" : node.type.slice("node.comfy.".length),
          inputs: {
            ...(node.type === "node.asset" ? { image: takes[node.values.asset] } : node.values),
            ...Object.fromEntries(
              Object.entries(node.inputs).map(([port, link]) => {
                const source = graphed.nodes[link.node];
                if (source.type === "node.text") return [port, source.values.text];
                return [port, [link.node, Object.keys(ported[source.type].outputs).indexOf(link.port)]];
              }),
            ),
          },
        },
      ]),
  );

export const lift = (history, output) => {
  const held = history.outputs[output.node];
  const [file] = held.videos ?? held.gifs ?? held.images;
  return file;
};

export const filled = (text, symbol, node, labels, medium) =>
  text
    .replace(/\{(\w+)\}/g, (_, name) => String(node.values[name] ?? symbol.values[name].default))
    .replace("@looks", () => {
      const filter = node.values.filter ?? symbol.values.filter.default;
      const amount = node.values.amount ?? symbol.values.amount.default;
      return looks.filter(looks.blended(looks.LOOKS[filter], amount));
    })
    .replace(/\[(\w+)\]/g, (_, name) => `[${Object.hasOwn(labels, name) ? labels[name] : `${medium}_${name}`}]`);

export const jobbed = (symbol, node, sources, part) => {
  const { video, audio, conform } = symbol.ours;
  const ports = sources.map((source) => source.port);
  const first = sources[0].facts;
  const parts = [];
  const maps = [];

  if (video !== false) {
    if (conform === "first") {
      parts.push(
        ...ports.map(
          (_, index) =>
            `[${index}:v]scale=${first.width}:${first.height}:force_original_aspect_ratio=decrease,` +
            `pad=${first.width}:${first.height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${first.rate},format=yuv420p[c${index}]`,
        ),
      );
    }
    const labels = Object.fromEntries(
      ports.map((port, index) => [port, conform === null ? `${index}:v` : `c${index}`]),
    );
    const rate = node.values.rate ?? (Object.hasOwn(symbol.values, "rate") ? symbol.values.rate.default : first.rate);
    const segments = filled(video === null ? `[${ports[0]}]null` : video, symbol, node, labels, "v").split(";");
    const last = segments.pop();
    parts.push(
      ...segments,
      `${last}[vraw]`,
      `[vraw]fps=${rate},format=yuv420p,pad=ceil(iw/2)*2:ceil(ih/2)*2[vout]`,
    );
    maps.push("[vout]");
  }

  const sounded = audio === null ? first.sounds : audio !== false && sources.some((source) => source.facts.sounds);
  if (sounded) {
    const labels = Object.fromEntries(
      ports.map((port, index) => [port, audio === null ? `${index}:a` : `a${index}`]),
    );
    if (audio !== null) {
      parts.push(
        ...sources.map(({ facts }, index) =>
          facts.sounds
            ? `[${index}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a${index}]`
            : `anullsrc=r=48000:cl=stereo,atrim=duration=${facts.seconds},asetpts=PTS-STARTPTS[a${index}]`,
        ),
      );
    }
    const segments = filled(audio === null ? `[${ports[0]}]anull` : audio, symbol, node, labels, "a").split(";");
    const last = segments.pop();
    parts.push(...segments, `${last}[aout]`);
    maps.push("[aout]");
  }

  if (maps.length === 0) throw new Error(`[vega] ${node.type} makes neither a picture nor a sound from its inputs`);
  const pictured = video !== false;
  return {
    job: {
      inputs: sources.map((source) => source.path),
      graph: parts.join(";"),
      maps,
      output: {
        path: part,
        options: [
          ...(pictured ? ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"] : []),
          ...(sounded ? ["-c:a", "aac", "-b:a", "192k"] : []),
          "-movflags", "+faststart", "-f", "mp4",
        ],
      },
      seconds: Math.max(1, sources.reduce((sum, source) => sum + source.facts.seconds, 0)),
    },
    ext: pictured ? "mp4" : "m4a",
  };
};

export const listed = async (home) => {
  const kept = new Map();
  for await (const entry of Deno.readDir(home)) {
    if (entry.name.endsWith(".part") || entry.name.endsWith(".json")) continue;
    kept.set(entry.name.slice(0, entry.name.lastIndexOf(".")), join(home, entry.name));
  }
  return kept;
};

export const landing = async (home, slug) => {
  try {
    return JSON.parse(await Deno.readTextFile(join(home, `${slug}.json`)));
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return {};
    throw error;
  }
};

export const graphed = async (ctx) => {
  const held = ctx.literal.trait.GRAPHED;
  const slug = ctx.literal.slug;
  const ffmpeg = ctx.providers.ffmpeg;
  const home = join(new Path(ctx.mode.mountpoint).absolute, "nodes");
  await Deno.mkdir(home, { recursive: true });

  graph.acyclic(held);
  const facts = {};
  const kinds = {};
  for (const id of graph.ids(held)) {
    if (graph.engine(graph.symbolOf(held, ctx.ported, id)) !== "loader") continue;
    const asset = held.nodes[id].values.asset;
    if (!Object.hasOwn(ctx.takes, asset)) continue;
    facts[asset] = await ffmpeg.probe(ctx.takes[asset].path);
    kinds[asset] = facts[asset].pictures ? (facts[asset].seconds > 0 ? "movie" : "picture") : "speech";
  }
  for (const wire of graph.wires(held)) {
    const sentence = graph.legal(held, ctx.ported, kinds, wire);
    if (sentence !== null) throw new Refusal(sentence);
  }
  if (!Object.hasOwn(held.nodes, held.output.node)) throw new Refusal(`the graph holds no node ${held.output.node}`);
  const output = graph.routed(held, ctx.ported, held.output);
  if (output === null) throw new Refusal(`the output ${held.output.node}.${held.output.port} is bypassed and passes nothing on`);

  const needed = new Set();
  const visit = (id) => {
    if (needed.has(id)) return;
    needed.add(id);
    for (const source of graph.sources(held, id)) visit(source);
  };
  visit(output.node);
  const keep = (id) => needed.has(id) || Boolean(held.nodes[id].bypass);
  const pruned = {
    ...held,
    nodes: Object.fromEntries(
      graph.ids(held).filter(keep).map((id) => [
        id,
        {
          ...held.nodes[id],
          inputs: Object.fromEntries(Object.entries(held.nodes[id].inputs).filter(([, link]) => keep(link.node))),
        },
      ]),
    ),
  };

  const feeds = Object.fromEntries(await fold.stamps(ctx.world, slug));
  const stamps = await graph.stamps(held, feeds);
  const kept = await listed(home);
  const landed = Object.fromEntries(
    Object.entries(await landing(home, slug)).filter(([id]) => Object.hasOwn(held.nodes, id)),
  );
  const land = async (id) => {
    landed[id] = stamps[id];
    await Deno.writeTextFile(join(home, `${slug}.json`), JSON.stringify(landed));
  };

  const names = Object.fromEntries(Object.keys(ctx.takes).map((asset) => [asset, asset]));
  const runs = graph.lower(pruned, names, ctx.ported, kinds);
  const total = Math.max(1, runs.reduce((sum, run) => sum + run.nodes.length, 0));
  let done = 0;

  const resolved = {
    loader: (link) => {
      const asset = held.nodes[link.node].values.asset;
      if (!Object.hasOwn(ctx.takes, asset)) throw new Refusal(`the asset ${asset} has no take yet`);
      return ctx.takes[asset].path;
    },
    inline: (link) => {
      throw new Refusal(`${link.node} gives text, which no node of ours reads as a file`);
    },
    ours: (link) => kept.get(stamps[link.node]),
    comfy: (link) => kept.get(stamps[link.node]),
  };
  const resultOf = (link) => {
    const path = resolved[graph.engine(graph.symbolOf(held, ctx.ported, link.node))](link);
    if (path === undefined) throw new Error(`[vega] node ${link.node} has no result under ${home}`);
    return path;
  };

  for (const id of graph.order(held)) {
    const engine = graph.engine(graph.symbolOf(held, ctx.ported, id));
    if (needed.has(id) && (engine === "loader" || engine === "inline")) await land(id);
  }

  for (const run of runs) {
    ctx.signal.throwIfAborted();
    if (run.engine === "ours") {
      for (const id of run.nodes) {
        ctx.signal.throwIfAborted();
        const stamp = stamps[id];
        if (!kept.has(stamp)) {
          const node = held.nodes[id];
          const symbol = ctx.ported[node.type];
          for (const name of symbol.ours.filters) {
            if (!(await ffmpeg.holds(name))) {
              throw new Error(`[vega] node ${id} (${node.type}) needs the ffmpeg filter ${name}, which this ffmpeg does not hold`);
            }
          }
          const wires = graph.arrivals(pruned, ctx.ported, id);
          const sources = [];
          for (const port of Object.keys(symbol.inputs)) {
            const wire = wires.find((one) => one.to.port === port);
            if (wire === undefined) throw new Refusal(`node ${id} reads ${port} from nothing`);
            const path = resultOf(wire.from);
            sources.push({ port, path, facts: await ffmpeg.probe(path) });
          }
          const built = jobbed(symbol, node, sources, join(home, `${stamp}.part`));
          ctx.progress(done / total, id);
          await ffmpeg.run(built.job, {
            progress: (fraction) => ctx.progress((done + fraction) / total, id),
            signal: ctx.signal,
          });
          const final = join(home, `${stamp}.${built.ext}`);
          await Deno.rename(built.job.output.path, final);
          kept.set(stamp, final);
        }
        await land(id);
        done += 1;
        ctx.progress(done / total, id);
      }
    } else if (run.outputs.length > 0) {
      const wanted = run.outputs.filter((link) => !kept.has(stamps[link.node]));
      if (wanted.length > 0) {
        const service = ctx.providers.comfyui;
        if (service === undefined) {
          throw new Error(
            `[vega] ${run.nodes.join(", ")} ${run.nodes.length === 1 ? "is a ComfyUI node" : "are ComfyUI nodes"}, ` +
              "and this daemon consumes no ComfyUI service — consume @vega/service/comfyui",
          );
        }
        ctx.progress(done / total, wanted[0].node);
        const loaders = new Map(
          Object.values(ctx.ported)
            .filter((symbol) => graph.engine(symbol) === "loader")
            .flatMap((symbol) => Object.entries(symbol.comfy.loads)),
        );
        const loads = new Map([...loaders.values()].map((load) => [load.class, load.input]));
        const prompt = structuredClone(run.prompt);
        for (const entry of Object.values(prompt)) {
          if (!loads.has(entry.class_type)) continue;
          const input = loads.get(entry.class_type);
          entry.inputs[input] = await service.upload(ctx.takes[entry.inputs[input]].path);
        }
        for (const wire of run.needs) {
          const kind = ctx.ported[held.nodes[wire.from.node].type].outputs[wire.from.port];
          if (!loaders.has(kind)) throw new Refusal(`no loader reads a ${kind} node`);
          prompt[wire.from.node] = {
            class_type: loaders.get(kind).class,
            inputs: { [loaders.get(kind).input]: await service.upload(resultOf(wire.from)) },
            _meta: { title: wire.from.node },
          };
          prompt[wire.to.node].inputs[wire.to.port] = [wire.from.node, 0];
        }
        const { id } = await service.send(prompt);
        const { outputs } = await service.follow(id, { signal: ctx.signal });
        for (const link of wanted) {
          const found = outputs[link.node];
          const [entry] = found.images ?? found.videos ?? found.gifs;
          const { bytes } = await service.fetch(entry);
          const part = join(home, `${stamps[link.node]}.part`);
          await Deno.writeFile(part, bytes);
          const final = join(home, `${stamps[link.node]}${extname(entry.filename)}`);
          await Deno.rename(part, final);
          kept.set(stamps[link.node], final);
        }
      }
      for (const id of run.nodes) await land(id);
      done += run.nodes.length;
      ctx.progress(done / total, run.nodes.at(-1));
    }
  }

  if (graph.engine(graph.symbolOf(held, ctx.ported, output.node)) === "inline") {
    const text = ctx.scratch("take.txt");
    await Deno.writeTextFile(text, held.nodes[output.node].values.text);
    return { path: text, type: "text/plain" };
  }
  const result = resultOf(output);
  const taken = ctx.scratch(`take${extname(result)}`);
  await Deno.copyFile(result, taken);
  return { path: taken, type: mime.of(taken) };
};
