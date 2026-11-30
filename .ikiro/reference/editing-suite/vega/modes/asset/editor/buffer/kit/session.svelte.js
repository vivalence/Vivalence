import { untrack } from "svelte";
import * as fold from "../../../../../domain/vega/fold.js";
import { Refusal } from "../../../../../domain/vega/refusal.js";
import { desk } from "./layout.js";
import { apply, back, COMMANDS, laid, named, parse, TOOLED } from "./commands.js";
import { rail } from "./rails.js";
import * as media from "./media.js";

export const WAITING = ["queued", "running", "paused"];

export function session(terminal, buffer) {
  let data = $state.raw({ ...buffer.data });
  let literals = $state.raw({});
  let names = $state.raw({});
  let notes = $state.raw([]);
  let ported = $state.raw({});
  let tree = $state.raw([]);
  let ready = $state(false);
  let fault = $state(null);
  let layout = $state("phone");
  let playing = $state(false);
  let playhead = $state(buffer.data.playhead ?? 0);
  let drafted = $state.raw([]);
  let echoed = $state.raw(null);
  let intent = $state.raw(null);
  let planned = $state.raw({ marks: {}, stamps: {} });
  let jobs = $state.raw({});
  let box = $state.raw(null);
  let paused = $state(false);
  let rendering = $state.raw(null);
  let fading = null;
  let sending = null;
  let following = null;
  let written = [];

  const canonical = (value) =>
    JSON.stringify(value, (key, held) => {
      if (held === null) return undefined;
      if (typeof held !== "object" || Array.isArray(held)) return held;
      const sorted = Object.entries(held).toSorted(([one], [two]) => (one < two ? -1 : 1));
      return Object.fromEntries(sorted);
    });

  const scene = () => [subject, selection, data.tool, data.node].join(" ");

  const print = (command, argument, refused) => {
    echoed = { command, argument, refused, scene: scene() };
    return echoed;
  };

  const persist = () => {
    clearTimeout(sending);
    sending = null;
    written = [...written.slice(-31), canonical(buffer.data)];
    terminal.client.runtime.entities.buffer
      .updateOne({ id: buffer.id }, { data: buffer.data })
      .catch((error) => print(null, null, `the buffer would not keep: ${error.message}`));
  };

  const keep = (patch) => {
    data = { ...data, ...patch };
    buffer.data = data;
    persist();
  };

  const soon = (patch) => {
    data = { ...data, ...patch };
    buffer.data = data;
    clearTimeout(sending);
    sending = setTimeout(persist, 400);
  };

  const known = (symbols) => {
    names = { ...names, ...Object.fromEntries(symbols.map((symbol) => [symbol.id, symbol.slug])) };
    ported = {
      ...ported,
      ...Object.fromEntries(
        symbols
          .filter((symbol) => symbol.traits.includes("PORTED"))
          .map((symbol) => [symbol.slug, symbol.trait.PORTED]),
      ),
    };
  };

  const slugged = (symbol) => {
    if (typeof symbol !== "string") return symbol.slug;
    if (Object.hasOwn(names, symbol)) return names[symbol];
    throw new Error(`[vega] a literal names the symbol ${symbol}, which no symbol load holds`);
  };

  const copied = (literal) => ({
    slug: literal.slug,
    ontology: literal.ontology,
    traits: [...literal.traits],
    trait: structuredClone(literal.trait),
    symbols: Array.isArray(literal.symbols)
      ? literal.symbols.map(slugged)
      : Object.hasOwn(literals, literal.slug) ? literals[literal.slug].symbols : [],
  });

  const landed = (answer) => {
    if (Array.isArray(answer)) return answer.forEach(landed);
    if (answer && Array.isArray(answer.retracted)) {
      const gone = [...answer.retracted, ...answer.joined];
      literals = Object.fromEntries(
        Object.entries(literals).filter(([slug]) => !gone.includes(slug)),
      );
      return;
    }
    if (answer && answer.slug && answer.trait && answer.traits && answer.ontology) {
      literals = { ...literals, [answer.slug]: copied(answer) };
    }
  };

  const call = async (nature, input) => {
    const answered = await buffer.mode.connection.call(nature, input);
    return { refused: answered.refused, answer: answered.answer };
  };

  const send = async (writes) => {
    let index = 0;
    try {
      for (; index < writes.length; index += 1) {
        const answered = await call(writes[index].nature, writes[index].input);
        if (answered.refused) return { refused: answered.refused, sent: index };
        landed(answered.answer);
      }
    } catch (error) {
      error.sent = index;
      throw error;
    }
    return { refused: null, sent: writes.length };
  };

  const plain = (sentence) => sentence.replace(/^\[vega\] /, "");

  const present = (slug) =>
    buffer.mode.daemon.modes.find((one) => one.type === "asset" && one.slug === slug);

  const mode = (slug) => {
    const found = present(slug);
    if (found === undefined) throw new Refusal(`this daemon's recipe has no @vega/asset/${slug}`);
    return found;
  };

  const lens = $derived(
    data.cut && Object.hasOwn(literals, data.cut)
      ? { cut: data.cut, ...(data.upto !== undefined && { upto: data.upto }) }
      : {},
  );
  const base = $derived(fold.fold(literals, lens));
  const world = $derived(apply(base, drafted));
  const subject = $derived(
    data.subject && Object.hasOwn(world, data.subject) ? data.subject : null,
  );
  const trail = $derived(data.trail ?? []);
  const stage = $derived.by(() => {
    if (!subject) return "home";
    const literal = world[subject];
    if (literal.traits.includes("FRAMED")) {
      return literal.symbols.includes("kind.film") ? "film" : "frame";
    }
    if (literal.traits.includes("GRAPHED")) return "graph";
    return "takes";
  });
  const frame = $derived(
    subject && world[subject].traits.includes("FRAMED") ? world[subject].trait.FRAMED : null,
  );
  const graphed = $derived(
    subject && world[subject].traits.includes("GRAPHED") ? world[subject].trait.GRAPHED : null,
  );
  const listed = $derived(
    notes
      .filter((note) => note.trait.TAKEN)
      .map((note) => ({ asset: note.asset, ...note.trait.TAKEN })),
  );
  const takes = $derived(Object.fromEntries(listed.map((take) => [
    take.asset,
    { ...take, kept: planned.stamps[take.asset] === take.stamp },
  ])));
  const marks = $derived.by(() => {
    const reached = subject ? [...fold.reach(world, subject)] : [];
    const never = Object.fromEntries(reached.map((asset) => [asset, "never"]));
    const held = { ...never, ...planned.marks };
    for (const job of Object.values(jobs)) {
      if (job.state === "failed") held[job.asset] = "failed";
      if (WAITING.includes(job.state)) held[job.asset] = "running";
    }
    return held;
  });
  const clips = $derived(frame ? laid(world, subject, marks, takes) : []);
  const shown = $derived(subject && Object.hasOwn(takes, subject) ? takes[subject] : null);
  const clock = $derived.by(() => {
    if (frame) {
      const ends = clips.filter((clip) => clip.live).map((clip) => clip.at + clip.duration);
      return { rate: frame.rate, length: Math.max(0, ...ends) };
    }
    if (shown === null || !shown.rate) return { rate: 1, length: 0 };
    return { rate: shown.rate, length: Math.round(shown.seconds * shown.rate) };
  });
  const length = $derived(clock.length);
  const stale = $derived(Object.values(planned.marks).filter((mark) => mark !== "kept").length);
  const kinds = $derived(Object.fromEntries(
    Object.values(literals)
      .filter((literal) => literal.ontology === "asset")
      .map((literal) => [
        literal.slug,
        literal.symbols.filter((symbol) => symbol.startsWith("kind.")),
      ]),
  ));
  const versions = $derived(
    Object.values(literals)
      .filter((literal) =>
        literal.traits.includes("SEQUENCED") && literal.trait.SEQUENCED.subject === subject
      )
      .map((literal) => ({
        slug: literal.slug,
        name: literal.trait.LABELED ? literal.trait.LABELED.name : literal.slug,
      })),
  );
  const selection = $derived(data.selected && data.selected.length ? data.selected[0] : null);
  const selected = $derived(clips.find((clip) => clip.slug === selection) ?? null);
  const progress = $derived.by(() => {
    const run = Object.values(jobs).filter((job) => job.state !== "failed");
    if (!run.some((job) => WAITING.includes(job.state))) return null;
    const done = run.reduce((sum, job) => sum + (job.state === "kept" ? 1 : job.fraction), 0);
    return done / run.length;
  });

  $effect(() =>
    untrack(() =>
      buffer.$data.subscribe((next) => {
        const heard = canonical(next);
        if (heard !== canonical(data) && written.includes(heard)) {
          buffer.data = data;
          return;
        }
        data = { ...next };
        if (!playing && next && next.playhead !== undefined) playhead = next.playhead;
      })
    )
  );

  $effect(() => {
    const literal = buffer.mode.daemon.entities.literal;
    const symbol = buffer.mode.daemon.entities.symbol;
    symbol.find({})
      .then((found) => {
        known(found);
        return literal.find({}, { populate: ["symbols"] });
      })
      .then((found) => {
        literals = Object.fromEntries(found.map((one) => [one.slug, copied(one)]));
        ready = true;
      })
      .catch((error) => (fault = error.message));
    const symbols = symbol.subscribe({}, (entity, event) => {
      if (event.op !== "delete") known([event.entity]);
    });
    const pushed = literal.subscribe({}, (entity, event) => {
      if (!ready) return;
      if (event.op === "delete") {
        literals = Object.fromEntries(
          Object.entries(literals).filter(([slug]) => slug !== event.entity.slug),
        );
        return;
      }
      literals = { ...literals, [event.entity.slug]: copied(event.entity) };
    });
    return () => {
      symbols();
      pushed();
    };
  });

  const noted = async () => {
    const found = await buffer.mode.daemon.entities.note
      .find({}, { populate: ["literal"], orderBy: { createdAt: "asc" } });
    notes = found.map((note) => ({ slug: note.slug, asset: note.literal.slug, trait: note.trait }));
  };

  const sourced = async (input) => {
    const answered = await mode("render").connection.call("/sourced", input);
    if (answered.refused) throw new Refusal(plain(answered.refused));
    if (answered.answer.kept.length) await noted();
  };

  $effect(() => {
    const load = () => noted().catch((error) => (fault = error.message));
    load();
    return buffer.mode.daemon.entities.note.subscribe({}, load);
  });

  const opened = $derived(ready && subject ? JSON.stringify({ asset: subject, ...lens }) : null);

  $effect(() => {
    if (opened === null) return;
    sourced(JSON.parse(opened)).catch((error) => {
      if (!(error instanceof Refusal)) return (fault = error.message);
      print("sourced", null, error.message);
    });
  });

  $effect(() => {
    if (!ready) return;
    const asked = { ...lens };
    const held = literals;
    let live = true;
    const waited = setTimeout(() => {
      call("/tree", asked)
        .then((answered) => {
          if (!live || !held) return;
          if (answered.refused) fault = answered.refused;
          else tree = answered.answer;
        })
        .catch((error) => (fault = error.message));
    }, 250);
    return () => {
      live = false;
      clearTimeout(waited);
    };
  });

  $effect(() => {
    if (!ready || !subject) return;
    const held = world;
    const asked = subject;
    const list = listed;
    let live = true;
    fold.plan(held, list, asked)
      .then((entries) => {
        if (!live) return;
        planned = {
          marks: Object.fromEntries(entries.map((entry) => [entry.asset, entry.mark])),
          stamps: Object.fromEntries(entries.map((entry) => [entry.asset, entry.stamp])),
        };
      })
      .catch((error) => (fault = error.message));
    return () => {
      live = false;
    };
  });

  $effect(() => () => {
    if (sending !== null) persist();
    if (following) following.abort();
    clearTimeout(fading);
  });

  $effect(() => {
    if (rendering === null || progress !== null) return;
    const run = rendering;
    rendering = null;
    untrack(() => {
      const states = run.stamps
        .filter((stamp) => Object.hasOwn(jobs, stamp))
        .map((stamp) => jobs[stamp].state);
      if (states.includes("failed")) return;
      const kept = states.filter((state) => state === "kept").length;
      const shown = print("render", `${run.asset} · ${kept} kept`, null);
      clearTimeout(fading);
      fading = setTimeout(() => {
        if (echoed === shown) echoed = null;
      }, 4000);
    });
  });

  const listing = (answer) => {
    paused = answer.paused;
    jobs = Object.fromEntries(answer.jobs.map((job) => [job.stamp, job]));
    if (answer.jobs.some((job) => WAITING.includes(job.state))) follow();
  };

  const looked = async () => {
    try {
      const answered = await mode("render").connection.call("/status", {});
      listing(answered.answer);
    } catch (error) {
      fault = error.message;
    }
  };

  $effect(() => {
    looked();
  });

  const heard = (job) => {
    if (job.state === "forgotten") {
      jobs = Object.fromEntries(Object.entries(jobs).filter(([stamp]) => stamp !== job.stamp));
      return;
    }
    const was = jobs[job.stamp];
    jobs = { ...jobs, [job.stamp]: job };
    if (job.state !== "failed" || (was && was.state === "failed")) return;
    print("render", job.asset, plain(job.sentence));
  };

  const follow = async () => {
    if (following) return;
    following = new AbortController();
    try {
      const events = mode("render").connection.stream("/progress", undefined, {
        body: {},
        signal: following.signal,
      });
      for await (const job of events) heard(job);
    } finally {
      following = null;
    }
    looked();
  };

  const controlled = async (nature) => {
    const answered = await mode("render").connection.call(nature, {});
    const command = nature.slice(1);
    if (answered.refused) return { refused: print(command, null, plain(answered.refused)).refused };
    listing(answered.answer);
    print(command, subject, null);
    return { refused: null };
  };

  const refused = (name, error) => {
    if (!(error instanceof Refusal)) throw error;
    drafted = [];
    return { refused: print(name, null, plain(error.message)).refused };
  };

  const idle = () => {
    const name = Object.hasOwn(TOOLED, data.tool) ? TOOLED[data.tool] : data.tool;
    const command = name && Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;
    if (command === null || !command.read || frame === null) return null;
    try {
      return { command: name, argument: command.echo(command.read(api), api), refused: null };
    } catch (error) {
      if (error instanceof Refusal) return null;
      throw error;
    }
  };

  const OPENS = {
    tool: (name) => api.pick(name),
    sheet: (name) => api.show(name),
  };

  const api = {
    get ready() { return ready; },
    get fault() { return fault; },
    get layout() { return layout; },
    get literals() { return literals; },
    get lens() { return lens; },
    get base() { return base; },
    get world() { return world; },
    get subject() { return subject; },
    get trail() { return trail; },
    get stage() { return stage; },
    get frame() { return frame; },
    get graphed() { return graphed; },
    get ported() { return ported; },
    get clips() { return clips; },
    get length() { return length; },
    get clock() { return clock; },
    get paused() { return paused; },
    get marks() { return marks; },
    get stale() { return stale; },
    get progress() { return progress; },
    get takes() { return takes; },
    get tree() { return tree; },
    get kinds() { return kinds; },
    get versions() { return versions; },
    get version() { return lens.cut ?? null; },
    get jobs() { return jobs; },
    get selection() { return selection; },
    get selected() { return selected; },
    get playhead() { return playhead; },
    get playing() { return playing; },
    get tool() { return data.tool ?? null; },
    get sheet() { return data.sheet ?? null; },
    get intent() { return intent; },
    get zoom() { return data.zoom ?? 1; },
    get node() { return data.node ?? null; },
    get port() { return data.port ?? null; },
    get canvas() { return data.canvas ?? { x: 0, y: 0, scale: 1 }; },
    get echo() {
      if (echoed !== null && echoed.scene === scene()) return echoed;
      const tooled = idle();
      if (tooled !== null) return tooled;
      return { command: null, argument: named(api), refused: null };
    },
    get rail() { return rail(api); },
    get undoable() { return Boolean(data.undo && data.undo.length); },
    get redoable() { return Boolean(data.redo && data.redo.length); },
    get box() { return box; },
    set box(next) { box = next; },
    get fonts() {
      if (present("import") === undefined) return null;
      return media.fonts(present("import"), terminal.client.runtime);
    },

    fit(width) {
      layout = desk(width) ? "desk" : "phone";
    },
    open(slug) {
      playing = false;
      playhead = 0;
      echoed = null;
      keep({
        subject: slug,
        trail: subject ? [...trail, subject] : [],
        selected: [],
        tool: null,
        sheet: null,
        node: null,
        port: null,
        playhead: 0,
      });
    },
    ascend() {
      if (!trail.length) return api.home();
      playing = false;
      echoed = null;
      keep({
        subject: trail.at(-1),
        trail: trail.slice(0, -1),
        selected: [],
        tool: null,
        sheet: null,
        node: null,
        port: null,
      });
    },
    home() {
      playing = false;
      echoed = null;
      keep({
        subject: undefined,
        trail: [],
        selected: [],
        tool: null,
        sheet: null,
        node: null,
        port: null,
      });
    },
    view(cut, upto) {
      echoed = null;
      keep({ cut: cut ?? undefined, upto, selected: [], tool: null });
    },
    select(slug) {
      echoed = null;
      const clip = clips.find((one) => one.slug === slug);
      const outside = clip && (playhead < clip.at || playhead >= clip.at + clip.duration);
      if (outside) playhead = Math.max(0, clip.at);
      const moved = playing ? {} : { playhead: Math.round(playhead) };
      keep({ selected: slug ? [slug] : [], tool: null, ...moved });
    },
    seek(frame) {
      playhead = Math.max(0, Math.round(frame));
      if (!playing) soon({ playhead });
    },
    play() {
      if (playhead >= length) playhead = 0;
      playing = true;
    },
    pause() {
      playing = false;
      soon({ playhead: Math.round(playhead) });
    },
    toggle() {
      if (playing) api.pause();
      else api.play();
    },
    advance(frame) {
      playhead = frame;
    },
    pick(tool) {
      drafted = [];
      intent = null;
      keep({ tool, sheet: null });
    },
    show(sheet) {
      intent = null;
      keep({ sheet });
    },
    scale(zoom) {
      soon({ zoom });
    },
    inspect(node) {
      soon({ node, port: null });
    },
    arm(port) {
      soon({ port });
    },
    pan(canvas) {
      soon({ canvas });
    },
    draft(name, argument) {
      const command = COMMANDS[name];
      try {
        drafted = command.writes(api, argument);
        print(name, command.echo(argument, api), null);
      } catch (error) {
        refused(name, error);
      }
    },
    async run(name, argument) {
      const command = COMMANDS[name];
      try {
        if (!command) throw new Refusal(`no command /${name}`);
        if (command.refuses) throw new Refusal(command.refuses);
        if (argument === undefined && command.dial) {
          api.pick(name);
          print(name, command.echo(command.read(api), api), null);
          intent = { command: name, argument: null };
          return { refused: null };
        }
        if (argument === undefined && command.opens) {
          const [opening, opened] = command.opens.split(":");
          OPENS[opening](opened);
          intent = { command: name, argument: null };
          print(name, null, null);
          return { refused: null };
        }
        for (const asset of command.sources ? command.sources(api, argument) : []) {
          const source = Object.hasOwn(world, asset) && world[asset].traits.includes("SOURCED");
          if (source && !Object.hasOwn(takes, asset)) await sourced({ asset });
        }
        const writes = command.writes ? command.writes(api, argument) : [];
        const before = base;
        const undone = back(before, writes);
        const words = command.echo(argument, api);
        let sent;
        try {
          sent = await send(writes);
        } catch (error) {
          await send(back(before, writes.slice(0, error.sent)));
          throw error;
        } finally {
          drafted = [];
        }
        if (sent.refused) {
          const restored = await send(back(before, writes.slice(0, sent.sent)));
          const sentence = restored.refused
            ? `${plain(sent.refused)} — and putting back refused: ${plain(restored.refused)}`
            : plain(sent.refused);
          return { refused: print(name, words, sentence).refused };
        }
        if (writes.length) {
          const entry = { words: `/${name} ${words}`.trim(), writes, back: undone };
          keep({ undo: [entry, ...(data.undo ?? [])].slice(0, 64), redo: [] });
        }
        const done = command.does ? await command.does(api, argument, writes) : null;
        if (done && Object.hasOwn(done, "refused")) return done;
        print(name, words, null);
        return { refused: null };
      } catch (error) {
        return refused(name, error);
      }
    },
    async undo() {
      const [entry, ...rest] = data.undo ?? [];
      if (!entry) return { refused: null };
      const sent = await send(entry.back);
      if (sent.refused) return { refused: print("undo", entry.words, plain(sent.refused)).refused };
      keep({ undo: rest, redo: [entry, ...(data.redo ?? [])] });
      print("undo", entry.words, null);
      return { refused: null };
    },
    async redo() {
      const [entry, ...rest] = data.redo ?? [];
      if (!entry) return { refused: null };
      const sent = await send(entry.writes);
      if (sent.refused) return { refused: print("redo", entry.words, plain(sent.refused)).refused };
      keep({ redo: rest, undo: [entry, ...(data.undo ?? [])] });
      print("redo", entry.words, null);
      return { refused: null };
    },
    say(signal) {
      if (!signal.trim().startsWith("/")) return terminal.repl.dispatch(signal);
      const { name, words } = parse(signal);
      const command = COMMANDS[name];
      try {
        if (!command) throw new Refusal(`no command /${name}`);
        const argument = words.length && command.parse ? command.parse(words, api) : undefined;
        return api.run(name, argument);
      } catch (error) {
        return refused(name, error);
      }
    },
    async render() {
      const asked = subject ?? selection;
      const input = {
        asset: asked,
        ...lens,
        ...(terminal.thread && { thread: terminal.thread.id }),
      };
      const answered = await mode("render").connection.call("/enqueue", input);
      if (answered.refused) {
        return { refused: print("render", asked, plain(answered.refused)).refused };
      }
      const queued = answered.answer.queued;
      print("render", `${asked} · ${queued.length} queued`, null);
      jobs = {
        ...jobs,
        ...Object.fromEntries(queued.map((job) => [
          job.stamp,
          { ...job, state: "queued", fraction: 0 },
        ])),
      };
      if (queued.length) {
        rendering = { asset: asked, stamps: queued.map((job) => job.stamp) };
        follow();
      }
      return { refused: null };
    },
    hold: () => controlled("/pause"),
    resume: () => controlled("/resume"),
    stop: () => controlled("/stop"),
    call,
    refuse: (name, sentence) => ({ refused: print(name, null, sentence).refused }),
    nodes: async (asset) => {
      const answered = await mode("render").connection.call("/nodes", { asset, ...lens });
      return { refused: answered.refused, answer: answered.answer };
    },
    receive: (file) => media.receive(mode("import"), terminal.client.runtime, file),
    commit: (input) =>
      media.commit(mode("import"), terminal.client.runtime, {
        ...input,
        slug: input.slug ?? media.slugged(world, input.path),
      }),
    address: (id) => media.address(mode("import"), terminal.client.runtime, id),
    strip: (id, count, height) =>
      media.strip(mode("import"), terminal.client.runtime, id, count, height ?? 90),
    poster: (id, height) => media.poster(mode("import"), terminal.client.runtime, id, height),
    peaks: (id, buckets) => media.peaks(mode("import"), id, buckets),
  };

  return api;
}
