import * as fold from "../vega/domain/vega/fold.js";
import * as schematics from "../vega/domain/vega/schematics.js";
import { OPS } from "../vega/domain/vega/generators/index.js";
import { store } from "../vega/domain/vega/tests/store.js";
import assets from "../vega/topographies/harbour/dataset/literals/assets.js";
import uses from "../vega/topographies/harbour/dataset/literals/uses.js";
import decisions from "../vega/topographies/harbour/dataset/literals/decisions.js";
import cuts from "../vega/topographies/harbour/dataset/literals/cuts.js";
import assetSymbols from "../vega/topologies/asset/dataset/symbols/ontological.js";
import useSymbols from "../vega/topologies/use/dataset/symbols/ontological.js";
import decisionSymbols from "../vega/topologies/decision/dataset/symbols/ontological.js";
import cutSymbols from "../vega/topologies/cut/dataset/symbols/ontological.js";
import nodeSymbols from "../vega/topologies/node/dataset/symbols/ported.js";

const MODE = { entity: { id: "demo" } };
const RATE = 24;
const SCALE = 3;
const COST = { SOURCED: 200, PARAMETRIC: 500, FRAMED: 900, HALLUCINATED: 2400, GRAPHED: 3000 };
const GLYPH = { kept: "●", stale: "◐", queued: "◌", rendering: "◌", failed: "✕", never: "○" };
const PORTED = Object.fromEntries(nodeSymbols.map((symbol) => [symbol.slug, symbol.trait.PORTED]));
const LABELS = Object.fromEntries([...assetSymbols, ...useSymbols, ...nodeSymbols].map((symbol) => [symbol.slug, symbol.trait.LABELED.name]));
const FACULTIES = new Set(assets.filter((asset) => asset.traits.includes("HALLUCINATED")).map((asset) => asset.trait.HALLUCINATED.faculty));

const { entities, seed } = store([...assetSymbols, ...useSymbols, ...decisionSymbols, ...cutSymbols, ...nodeSymbols]);
seed([...assets, ...uses, ...decisions, ...cuts]);

const state = {
  buffers: [],
  active: 0,
  serial: 0,
  wire: [],
  queue: { rendering: null, waiting: [], failed: {} },
  pictures: new Map(),
  posters: new Map(),
  files: new Map(),
  playing: false,
  comparing: false,
  linking: null,
  screen: null,
  view: null,
};

const h = (tag, props, ...children) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "class") el.className = value;
    else if (key === "style") Object.assign(el.style, value);
    else if (key === "value") el.value = value;
    else if (key === "checked") el.checked = value;
    else if (value !== false && value != null) el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat(3).filter((child) => child != null && child !== false));
  return el;
};

const timecode = (frame) => {
  const whole = Math.max(0, Math.floor(frame));
  const two = (n) => String(n).padStart(2, "0");
  return `${two(Math.floor(whole / RATE / 60))}:${two(Math.floor(whole / RATE) % 60)}:${two(whole % RATE)}`;
};

const active = () => state.buffers.find((buffer) => buffer.id === state.active);

const spawn = (mode, data) => {
  state.buffers.push({ id: ++state.serial, mode, data });
  state.active = state.serial;
};

const lensOf = (buffer) => {
  if (buffer.mode === "asset/editor") return buffer.data.cut ? { cut: buffer.data.cut, upto: buffer.data.upto } : {};
  return { cut: buffer.data.cut, upto: buffer.data.upto };
};

const logged = (who, route, input, fault) => {
  state.wire.unshift({ who, route, input, fault });
  state.wire.length = Math.min(state.wire.length, 40);
};

const write = (patch, quiet) => {
  const buffer = active();
  buffer.data = { ...buffer.data, ...patch };
  if (!quiet) logged("buffer.data", "←", patch);
};

// ---------------------------------------------------------------- the worker, standing in for asset/render

const markOf = (one) => {
  if (!one) return null;
  if (Object.hasOwn(state.queue.failed, one.stamp)) return "failed";
  if (state.queue.rendering && state.queue.rendering.stamp === one.stamp) return "rendering";
  if (state.queue.waiting.some((job) => job.stamp === one.stamp)) return "queued";
  return one.mark;
};

const glyph = (one) => {
  const mark = markOf(one);
  if (!mark) return h("span", { class: "mark none" }, "·");
  const text = mark === "rendering" ? `◌ ${Math.round(state.queue.rendering.progress * 100)}%` : GLYPH[mark];
  return h("span", { class: `mark ${mark}`, "data-stamp": one.stamp, "data-mark": one.mark, title: `${mark} · ${one.stamp}` }, text);
};

const remark = () => {
  for (const el of document.querySelectorAll("[data-stamp]")) {
    const mark = markOf({ stamp: el.dataset.stamp, mark: el.dataset.mark });
    el.className = `mark ${mark}`;
    el.textContent = mark === "rendering" ? `◌ ${Math.round(state.queue.rendering.progress * 100)}%` : GLYPH[mark];
  }
};

const pictured = async (world, literal, kept) => {
  const recipe = fold.recipe(literal);
  const entity = await entities.literal.named(literal.slug);
  const kinds = entity.symbols.getItems().map((symbol) => symbol.slug);
  if (recipe === "FRAMED") {
    const clips = fold.clips(world, literal.slug).map((use) => ({ ...use.trait.PLACED, stamp: kept.get(use.trait.PLACED.ref) }));
    return {
      type: "frame",
      name: literal.trait.LABELED.name,
      clips,
      ops: fold.ops(world, literal.slug).map((use) => {
        const held = world[use.trait.PLACED.ref].trait.PARAMETRIC;
        return {
          generator: held.generator,
          params: OPS[held.generator].input.fill({ ...held.params, ...use.trait.PLACED.params }),
          joins: use.trait.JOINED.joins,
          at: use.trait.PLACED.at,
          duration: use.trait.PLACED.span.duration,
        };
      }),
      frames: Math.max(1, ...clips.map((clip) => clip.at + clip.span.duration)),
    };
  }
  const text = {
    HALLUCINATED: () => literal.trait.HALLUCINATED.prompt,
    GRAPHED: () => Object.values(literal.trait.GRAPHED.nodes).filter((node) => node.type === "node.text").map((node) => node.values.text).join(" · "),
    PARAMETRIC: () => `${literal.trait.PARAMETRIC.generator} ${JSON.stringify(literal.trait.PARAMETRIC.params)}`,
    SOURCED: () => literal.trait.SOURCED.file,
  }[recipe]();
  const poster = recipe === "SOURCED" ? state.posters.get(literal.trait.SOURCED.hash) : undefined;
  const seconds = recipe === "HALLUCINATED" && literal.trait.HALLUCINATED.settings.seconds;
  return {
    type: "leaf",
    name: literal.trait.LABELED.name,
    recipe,
    text,
    still: kinds.some((kind) => ["kind.character", "kind.location", "kind.still"].includes(kind)),
    steer: fold.inputs(world, literal.slug).map((input) => kept.get(input)),
    poster: poster && poster.bitmap,
    frames: poster ? poster.frames : seconds ? seconds * RATE : 96,
  };
};

const rendered = async (job) => {
  const world = fold.fold(await entities.literal.world(), job);
  const plan = await fold.plan(world, await entities.note.takes(), job.asset);
  const asked = plan.at(-1);
  if (asked.stamp !== job.stamp || asked.mark === "kept") return;
  const kept = new Map(plan.filter((one) => one.mark === "kept").map((one) => [one.asset, one.stamp]));
  const waiting = fold.inputs(world, job.asset).filter((input) => !kept.has(input));
  if (waiting.length) throw new Error(`${waiting.join(", ")} has no take yet — "${job.asset}" waits on it`);
  const literal = world[job.asset];
  const recipe = fold.recipe(literal);
  if (recipe === "PARAMETRIC" && Object.hasOwn(OPS, literal.trait.PARAMETRIC.generator)) throw new Error(`"${literal.trait.PARAMETRIC.generator}" makes no take`);
  if (recipe === "HALLUCINATED" && !FACULTIES.has(literal.trait.HALLUCINATED.faculty)) throw new Error(`no faculty "${literal.trait.HALLUCINATED.faculty}" on this instance`);
  for (let spent = 0; spent < COST[recipe]; spent += 100) {
    state.queue.rendering.progress = spent / COST[recipe];
    remark();
    await new Promise((done) => setTimeout(done, 100));
  }
  state.pictures.set(job.stamp, { ...(await pictured(world, literal, kept)), stamp: job.stamp });
  const kind = state.pictures.get(job.stamp).still ? "png" : "mp4";
  await entities.note.take({ literal: await entities.literal.named(job.asset), stamp: job.stamp, file: `takes/${job.asset}-${job.stamp}.${kind}` }, MODE);
};

const drain = async () => {
  if (state.queue.rendering) return;
  while (state.queue.waiting.length) {
    const job = state.queue.waiting.shift();
    state.queue.rendering = { ...job, progress: 0 };
    await rendered(job).catch((error) => (state.queue.failed[job.stamp] = `${job.asset}: ${error.message}`));
    state.queue.rendering = null;
    await refresh();
  }
};

const enqueue = async (input) => {
  const busy = new Set([...state.queue.waiting, ...(state.queue.rendering ? [state.queue.rendering] : [])].map((job) => job.stamp));
  const missed = (await entities.literal.plan(input)).filter((one) => one.mark !== "kept" && !busy.has(one.stamp));
  for (const one of missed) {
    delete state.queue.failed[one.stamp];
    state.queue.waiting.push({ asset: one.asset, stamp: one.stamp, cut: input.cut, upto: input.upto });
  }
  drain();
  return { queued: missed.length, depth: state.queue.waiting.length };
};

// ---------------------------------------------------------------- signals: the domain's aperture and each mode's tools

const ROUTES = {
  "vega/asset": (input) => entities.literal.asset(input, MODE),
  "vega/use": (input) => entities.literal.use(input, MODE),
  "vega/move": ({ slug, ...to }) => entities.literal.move(slug, to),
  "vega/save": (input) => entities.literal.save(input, MODE),
  "vega/decision": (input) => entities.literal.decision(input, MODE),
  "vega/cut": (input) => entities.literal.cut(input, MODE),
  "vega/retract": (input) => entities.literal.retract(input.slugs),
  "vega/render": (input) => enqueue(input),
  "asset/editor/open": (input) => write({ subject: input.slug, trail: [], selected: [], playhead: 0, draft: {} }, true),
  "asset/editor/descend": async (input) => {
    const use = await entities.literal.named(input.use);
    const data = active().data;
    write({ trail: [...data.trail, data.subject], subject: use.trait.PLACED.ref, selected: [], playhead: 0, draft: {} }, true);
  },
  "asset/editor/ascend": (input) => {
    const data = active().data;
    const at = input.to ?? data.trail.length - 1;
    write({ subject: data.trail[at], trail: data.trail.slice(0, at), selected: [], playhead: 0, draft: {} }, true);
  },
  "asset/editor/select": (input) => write({ selected: input.slugs, draft: {} }, true),
  "cut/editor/open": (input) => write({ cut: input.cut, upto: undefined, selected: [], draft: {} }, true),
  "cut/editor/upto": (input) => write({ upto: input.upto }, true),
  "cut/editor/select": (input) => write({ selected: input.slugs, draft: {} }, true),
  "cut/player/open": (input) => write({ cut: input.cut, upto: undefined, playhead: 0 }, true),
  "cut/player/chapter": (input) => write({ upto: input.upto, playhead: 0 }, true),
};

const UNDO = {
  "vega/save": async (input) => {
    const world = fold.fold(await entities.literal.world(), input);
    const was = Object.entries(input.trait).map(([trait, fields]) => [trait, Object.fromEntries(Object.keys(fields).map((field) => [field, world[input.target].trait[trait][field]]))]);
    return [{ route: "vega/save", input: { ...input, trait: Object.fromEntries(was) } }];
  },
  "vega/use": async (input) => {
    const slug = `${input.layer}.${input.name}`;
    return (await entities.literal.findOne({ slug })) ? [] : [{ route: "vega/retract", input: { slugs: [slug] } }];
  },
  "vega/retract": async (input) => {
    const world = await entities.literal.world();
    return input.slugs.filter((slug) => world[slug].ontology === "use").map((slug) => ({
      route: "vega/use",
      input: { ...world[slug].trait.PLACED, ...(world[slug].traits.includes("JOINED") && { joins: world[slug].trait.JOINED.joins }) },
    }));
  },
};

const send = async (route, input, undoing) => {
  const [who, nature] = [route.slice(0, route.lastIndexOf("/")), route.slice(route.lastIndexOf("/"))];
  try {
    const back = !undoing && Object.hasOwn(UNDO, route) && active().mode === "asset/editor" ? await UNDO[route](input) : [];
    await ROUTES[route](input);
    logged(who, nature, input);
    if (back.length) write({ undo: [{ words: `${nature} ${input.slug ?? input.name ?? input.target ?? ""}`, writes: back }, ...active().data.undo].slice(0, 20) }, true);
  } catch (error) {
    logged(who, nature, input, error.message);
  }
  await refresh();
};

const put = (target, changes) => send("vega/save", { target, trait: changes, ...state.view.lens });

const decide = async (target, changes) => {
  const { literals, lens } = state.view;
  const sequenced = literals[lens.cut].trait.SEQUENCED;
  const slug = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${target.replaceAll(".", "-")}-${n}`).find((one) => !Object.hasOwn(literals, one));
  await send("vega/decision", { slug, name: `${Object.values(changes).flatMap(Object.keys).join(", ")} of ${target}`, target, trait: changes });
  const sections = sequenced.sections.length ? sequenced.sections : [{ name: "decided", decisions: [] }];
  const next = [...sections.slice(0, -1), { ...sections.at(-1), decisions: [...sections.at(-1).decisions, slug] }];
  await send("vega/cut", { slug: lens.cut, subject: sequenced.subject, sections: next });
  write({ upto: undefined, draft: {} });
  await refresh();
};

// ---------------------------------------------------------------- the pictures: a take, drawn

const hue = (stamp) => parseInt(stamp.slice(0, 6), 16) % 360;

const figure = (g, x, ground, size, colour) => {
  g.fillStyle = colour;
  g.beginPath();
  g.arc(x, ground - size * 2.1, size * 0.42, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(x - size * 0.55, ground);
  g.quadraticCurveTo(x - size * 0.6, ground - size * 1.6, x, ground - size * 1.65);
  g.quadraticCurveTo(x + size * 0.6, ground - size * 1.6, x + size * 0.55, ground);
  g.fill();
};

const leaf = (g, picture, frame, w, h) => {
  const tone = hue(picture.stamp);
  const t = Math.min(1, Math.max(0, frame / picture.frames));
  if (picture.poster) {
    const scale = Math.max(w / picture.poster.width, h / picture.poster.height);
    g.drawImage(picture.poster, (w - picture.poster.width * scale) / 2, (h - picture.poster.height * scale) / 2, picture.poster.width * scale, picture.poster.height * scale);
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(w * t - 1, 0, 2, h);
  } else if (picture.still) {
    const back = g.createLinearGradient(0, 0, 0, h);
    back.addColorStop(0, `hsl(${tone}, 28%, 24%)`);
    back.addColorStop(1, `hsl(${tone}, 32%, 10%)`);
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    figure(g, w / 2, h * 1.02, h * 0.36, `hsl(${tone}, 62%, 58%)`);
  } else {
    const horizon = h * 0.62;
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, `hsl(${tone}, 52%, 34%)`);
    sky.addColorStop(1, `hsl(${(tone + 40) % 360}, 70%, 72%)`);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, horizon);
    g.fillStyle = `hsl(${(tone + 40) % 360}, 90%, 88%)`;
    g.beginPath();
    g.arc(w * (0.12 + 0.76 * t), horizon - Math.sin(Math.PI * (0.15 + 0.7 * t)) * h * 0.4, h * 0.06, 0, Math.PI * 2);
    g.fill();
    const sea = g.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, `hsl(${(tone + 200) % 360}, 46%, 30%)`);
    sea.addColorStop(1, `hsl(${(tone + 200) % 360}, 52%, 10%)`);
    g.fillStyle = sea;
    g.fillRect(0, horizon, w, h - horizon);
    g.strokeStyle = "rgba(255,255,255,0.16)";
    g.lineWidth = Math.max(1, h / 240);
    for (let row = 0; row < 5; row++) {
      const y = horizon + (h - horizon) * (0.14 + row * 0.18);
      g.beginPath();
      for (let x = 0; x <= w; x += w / 40) g.lineTo(x, y + Math.sin(x / (w / 14) + frame / 6 + row * 2) * (h / 140) * (row + 1));
      g.stroke();
    }
    g.fillStyle = "hsl(220, 16%, 9%)";
    g.fillRect(0, h * 0.74, w * 0.72, h * 0.26);
    picture.steer.forEach((stamp, index) => figure(g, w * (0.12 + 0.42 * t) + index * h * 0.16, h * 0.74, h * 0.15, `hsl(${hue(stamp)}, 62%, 58%)`));
  }
  g.fillStyle = "rgba(0,0,0,0.42)";
  g.fillRect(0, 0, w, h * 0.13);
  g.fillStyle = "#fff";
  g.font = `600 ${h * 0.058}px system-ui, sans-serif`;
  g.textBaseline = "middle";
  g.fillText(picture.name, w * 0.025, h * 0.066);
  g.font = `${h * 0.036}px ui-monospace, monospace`;
  g.textAlign = "right";
  g.fillText(`${picture.recipe.toLowerCase()} · ${picture.stamp}`, w * 0.975, h * 0.066);
  g.textAlign = "left";
  g.fillStyle = "rgba(255,255,255,0.78)";
  g.font = `${h * 0.036}px system-ui, sans-serif`;
  g.fillText(picture.text.length > 72 ? `${picture.text.slice(0, 71)}…` : picture.text, w * 0.025, h * 0.95);
};

const draw = (g, picture, frame, w, h) => {
  if (!picture) return;
  if (picture.type === "leaf") return leaf(g, picture, frame, w, h);
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  const ordered = picture.clips.filter((clip) => clip.track.startsWith("V")).sort((a, b) => (a.track === b.track ? a.at - b.at : a.track < b.track ? -1 : 1));
  for (const clip of ordered) {
    if (frame < clip.at || frame >= clip.at + clip.span.duration) continue;
    const live = picture.ops.filter((op) => OPS[op.generator].on(op.joins).includes(clip.name) && frame >= op.at && frame < op.at + op.duration);
    g.save();
    for (const op of live) {
      if (op.generator === "op.crossfade") g.globalAlpha = (frame - op.at) / op.duration;
      if (op.generator === "op.grade") g.filter = `saturate(${op.params.saturation}) contrast(${op.params.contrast}) brightness(${1 + op.params.brightness})`;
    }
    draw(g, state.pictures.get(clip.stamp), frame - clip.at + clip.span.start, w, h);
    g.restore();
  }
};

const thumb = (picture, width) => {
  const canvas = h("canvas", { width: width * 2, height: (width * 2 * 9) / 16, class: "thumb" });
  draw(canvas.getContext("2d"), picture, picture.frames * 0.4, canvas.width, canvas.height);
  return canvas;
};

const shown = (entry, takes) => {
  const mark = markOf(entry);
  if (entry.mark === "kept") return { picture: state.pictures.get(entry.stamp), dim: false, mark, entry };
  if (entry.mark === "stale") return { picture: state.pictures.get(takes.find((take) => take.file === entry.file).stamp), dim: true, mark, entry };
  return { picture: null, dim: false, mark, entry };
};

const tick = () => {
  const canvas = document.getElementById("screen");
  const buffer = active();
  if (canvas && state.screen) {
    const screen = state.comparing && state.screen.compare ? state.screen.compare : state.screen;
    const frames = screen.picture ? screen.picture.frames : 1;
    if (state.playing && screen.picture) {
      const now = performance.now();
      const next = buffer.data.playhead + ((now - state.clock) / 1000) * RATE;
      state.clock = now;
      buffer.data.playhead = next >= frames ? 0 : next;
      if (next >= frames) state.playing = false;
    }
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.globalAlpha = screen.dim ? 0.38 : 1;
    draw(g, screen.picture, Math.min(buffer.data.playhead, frames - 1), canvas.width, canvas.height);
    g.globalAlpha = 1;
    for (const el of document.querySelectorAll(".timecode")) el.textContent = `${timecode(buffer.data.playhead)} / ${timecode(frames)}`;
    for (const el of document.querySelectorAll(".playhead")) el.style.left = `${buffer.data.playhead * SCALE}px`;
    for (const el of document.querySelectorAll(".scrub")) if (document.activeElement !== el) (el.max = frames - 1), (el.value = buffer.data.playhead);
    for (const el of document.querySelectorAll(".play")) el.textContent = state.playing ? "❚❚" : "▶";
  }
  requestAnimationFrame(tick);
};

const toggle = () => {
  state.playing = !state.playing;
  state.clock = performance.now();
};

// ---------------------------------------------------------------- shared parts

const viewer = (screen, said) => {
  const overlay = {
    never: "○ never rendered",
    stale: "◐ stale — the last take, dimmed",
    queued: "◌ queued",
    rendering: "◌ rendering",
    failed: `✕ ${state.queue.failed[screen.entry.stamp] ?? ""}`,
  }[screen.mark];
  return h("div", { class: "viewer" },
    h("div", { class: "frame" }, h("canvas", { id: "screen", width: 960, height: 540 }), overlay && h("div", { class: `overlay ${screen.mark}` }, overlay)),
    said && h("div", { class: "said" }, said),
    h("div", { class: "transport" },
      h("button", { class: "key", title: "to the start", onclick: () => ((active().data.playhead = 0), (state.playing = false)) }, "◀"),
      h("button", { class: "key play", title: "space", onclick: toggle }, "▶"),
      h("input", { class: "scrub", type: "range", min: 0, max: 1, value: 0, oninput: (event) => ((active().data.playhead = Number(event.target.value)), (state.playing = false)) }),
      h("span", { class: "timecode" }, "00:00:00"),
    ),
  );
};

const counts = (plan) => {
  const marks = Object.groupBy(plan.map(markOf), (mark) => mark);
  return ["stale", "never", "queued", "rendering", "failed"].filter((mark) => Object.hasOwn(marks, mark)).map((mark) => `${marks[mark].length} ${mark}`);
};

const status = (plan, input) => {
  const open = counts(plan);
  const busy = plan.every((one) => ["kept", "queued", "rendering"].includes(markOf(one)));
  return h("div", { class: "status" },
    h("span", { class: "muted" }, open.length ? open.join(" · ") : "every take kept"),
    h("button", { class: "key primary", disabled: busy, onclick: () => send("vega/render", input) }, "render ▸"),
  );
};

const drag = (event, onMove, onEnd) => {
  const start = { x: event.clientX, y: event.clientY };
  let moved = false;
  const move = (now) => {
    if (!moved && Math.hypot(now.clientX - start.x, now.clientY - start.y) < 4) return;
    moved = true;
    onMove(now.clientX - start.x, now.clientY - start.y, now);
  };
  const up = (now) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    onEnd(moved, now);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
};

const control = (schema, value, onChange) => {
  if (schema.enum) return h("select", { class: "field", onchange: (event) => onChange(event.target.value) }, schema.enum.map((one) => h("option", { selected: one === value }, one)));
  if (schema.type === "boolean") return h("input", { type: "checkbox", checked: value === true, onchange: (event) => onChange(event.target.checked) });
  if (schema.type === "integer" || schema.type === "number") {
    return h("input", { class: "field", type: "number", value: value ?? "", oninput: (event) => event.target.value !== "" && onChange(Number(event.target.value)) });
  }
  if (schema.type === "string") {
    const long = String(value ?? "").length > 34;
    return h(long ? "textarea" : "input", { class: "field", rows: 3, value: value ?? "", placeholder: (schema.examples ?? [""])[0], oninput: (event) => onChange(event.target.value) });
  }
  return h("textarea", {
    class: "field code",
    rows: Math.min(8, JSON.stringify(value ?? null, null, 1).split("\n").length),
    value: JSON.stringify(value ?? null, null, 1),
    oninput: (event) => {
      try {
        onChange(JSON.parse(event.target.value));
        event.target.classList.remove("bad");
      } catch {
        event.target.classList.add("bad");
      }
    },
  });
};

// ---------------------------------------------------------------- asset/editor

const timeline = (view, subject) => {
  const data = view.buffer.data;
  const inside = fold.uses(view.world, subject.slug);
  const tracks = [...new Set(["V1", "A1", ...inside.map((use) => use.trait.PLACED.track)])].sort((a, b) => (a[0] === b[0] ? (a < b ? -1 : 1) : a[0] === "V" ? -1 : 1));
  const end = Math.max(0, ...inside.map((use) => use.trait.PLACED.at + use.trait.PLACED.span.duration));
  const frames = Math.max(end + 144, 432);
  const edges = inside.flatMap((use) => [use.trait.PLACED.at, use.trait.PLACED.at + use.trait.PLACED.span.duration]);
  const snap = (frame, own) => edges.filter((edge) => !own.includes(edge)).find((edge) => Math.abs(edge - frame) <= 4) ?? frame;

  const clip = (use) => {
    const placed = use.trait.PLACED;
    const op = use.traits.includes("JOINED");
    const entry = view.plans.get(placed.ref);
    const el = h("div", {
      class: `clip${op ? " op" : ""}${data.selected.includes(use.slug) ? " selected" : ""}${placed.active ? "" : " held"}`,
      style: { left: `${placed.at * SCALE}px`, width: `${placed.span.duration * SCALE}px` },
      title: `${use.slug} ← ${placed.ref} · at ${placed.at} for ${placed.span.duration}${op ? ` · joins ${use.trait.JOINED.joins.join(", ")}` : ""}`,
      onpointerdown: (event) => {
        if (event.button) return;
        event.stopPropagation();
        const edge = event.target.dataset.edge;
        let next = {};
        drag(event, (dx) => {
          const delta = Math.round(dx / SCALE);
          if (edge === "r") next = { span: { start: placed.span.start, duration: Math.max(1, snap(placed.at + placed.span.duration + delta, [placed.at, placed.at + placed.span.duration]) - placed.at) } };
          else if (edge === "l") {
            const trim = Math.max(-Math.min(placed.span.start, placed.at), Math.min(delta, placed.span.duration - 1));
            next = { at: placed.at + trim, span: { start: placed.span.start + trim, duration: placed.span.duration - trim } };
          } else next = { at: Math.max(0, snap(placed.at + delta, [placed.at, placed.at + placed.span.duration])) };
          el.style.left = `${(next.at ?? placed.at) * SCALE}px`;
          el.style.width = `${(next.span ?? placed.span).duration * SCALE}px`;
        }, (moved, now) => {
          if (moved) return put(use.slug, { PLACED: next });
          if (now.detail === 2 || state.again === use.slug) return state.spawning ? (spawn("asset/editor", editor(placed.ref)), refresh()) : send("asset/editor/descend", { use: use.slug });
          state.again = use.slug;
          setTimeout(() => (state.again = null), 350);
          const many = now.shiftKey || now.metaKey;
          send("asset/editor/select", { slugs: many ? [...new Set([...data.selected, use.slug])] : [use.slug] });
        });
      },
    },
      !op && h("i", { class: "edge l", "data-edge": "l" }),
      h("span", { class: "label" }, glyph(entry), ` ${op ? LABELS[view.world[placed.ref].trait.PARAMETRIC.generator] : placed.name}`),
      !op && h("i", { class: "edge r", "data-edge": "r" }),
    );
    return el;
  };

  const ruler = h("div", {
    class: "ruler",
    style: { width: `${frames * SCALE}px` },
    onpointerdown: (event) => {
      const left = event.currentTarget.getBoundingClientRect().left;
      const seek = (now) => ((active().data.playhead = Math.max(0, Math.round((now.clientX - left) / SCALE))), (state.playing = false));
      seek(event);
      drag(event, (dx, dy, now) => seek(now), () => {});
    },
  }, Array.from({ length: Math.ceil(frames / RATE) }, (_, second) => h("span", { class: "tickmark", style: { left: `${second * RATE * SCALE}px` } }, second % 2 ? "" : timecode(second * RATE))));

  return h("div", { class: "timeline", "data-zone": "3" },
    h("div", { class: "gutter" }, h("div", { class: "ruler" }), tracks.map((track) => h("div", { class: "track-name" }, track))),
    h("div", { class: "lanes" },
      ruler,
      tracks.map((track) =>
        h("div", {
          class: "track",
          style: { width: `${frames * SCALE}px` },
          ondragover: (event) => event.preventDefault(),
          ondrop: (event) => {
            event.preventDefault();
            const ref = event.dataTransfer.getData("text/plain");
            if (!ref) return;
            const taken = inside.map((use) => use.trait.PLACED.name);
            const name = Array.from({ length: 99 }, (_, n) => `${ref}.${n}`).find((one) => !taken.includes(one));
            const entry = view.plans.get(ref);
            const picture = entry && entry.mark === "kept" ? state.pictures.get(entry.stamp) : null;
            const at = Math.max(0, snap(Math.round((event.clientX - event.currentTarget.getBoundingClientRect().left) / SCALE), []));
            send("vega/use", { layer: subject.slug, name, ref, track, at, span: { start: 0, duration: picture ? picture.frames : 96 }, active: true });
          },
        }, inside.filter((use) => use.trait.PLACED.track === track).map(clip)),
      ),
      h("div", { class: "playhead" }),
    ),
  );
};

const graph = (view, subject) => {
  const data = view.buffer.data;
  const graphed = subject.trait.GRAPHED;
  const WIDTH = 190;
  const rows = (node) => [
    ...Object.keys(PORTED[node.type].inputs).map((port) => ({ side: "in", port })),
    ...Object.keys(PORTED[node.type].outputs).map((port) => ({ side: "out", port })),
  ];
  const anchor = (id, side, port) => {
    const node = graphed.nodes[id];
    const index = rows(node).findIndex((row) => row.side === side && row.port === port);
    return [node.at[0] + 24 + (side === "out" ? WIDTH : 0), node.at[1] + 24 + 30 + index * 22 + 11];
  };
  const rewrite = (nodes) => put(subject.slug, { GRAPHED: { nodes } });
  const links = Object.entries(graphed.nodes).flatMap(([id, node]) => Object.entries(node.inputs).map(([port, link]) => {
    const [x1, y1] = anchor(link.node, "out", link.port);
    const [x2, y2] = anchor(id, "in", port);
    return `<path d="M${x1},${y1} C${x1 + 70},${y1} ${x2 - 70},${y2} ${x2},${y2}"/>`;
  }));
  const wires = h("div", { class: "wires" });
  wires.innerHTML = `<svg width="100%" height="100%">${links.join("")}</svg>`;

  const card = ([id, node]) => {
    const picked = data.selected.includes(`${subject.slug}#${id}`);
    const el = h("div", { class: `node${picked ? " selected" : ""}${id === graphed.output.node ? " output" : ""}`, style: { left: `${node.at[0] + 24}px`, top: `${node.at[1] + 24}px`, width: `${WIDTH}px` } },
      h("header", {
        onpointerdown: (event) => {
          let at = node.at;
          drag(event, (dx, dy) => {
            at = [Math.max(0, node.at[0] + dx), Math.max(0, node.at[1] + dy)];
            el.style.left = `${at[0] + 24}px`;
            el.style.top = `${at[1] + 24}px`;
          }, (moved, now) => {
            if (moved) return rewrite({ ...graphed.nodes, [id]: { ...node, at } });
            if (node.type === "node.asset" && (now.detail === 2 || state.again === id)) return send("asset/editor/open", { slug: node.values.asset });
            state.again = id;
            setTimeout(() => (state.again = null), 350);
            send("asset/editor/select", { slugs: [`${subject.slug}#${id}`] });
          });
        },
      }, h("b", null, LABELS[node.type]), h("span", { class: "muted" }, ` ${node.type}${id === graphed.output.node ? " · output" : ""}`)),
      rows(node).map((row) => h("div", {
        class: `port ${row.side}${state.linking && state.linking.node === id && state.linking.port === row.port && row.side === "out" ? " linking" : ""}`,
        title: row.side === "out" ? "click, then click an input" : "click after an output; alt-click unlinks",
        onclick: (event) => {
          if (row.side === "out") return (state.linking = { node: id, port: row.port }), refresh();
          if (event.altKey) return rewrite({ ...graphed.nodes, [id]: { ...node, inputs: Object.fromEntries(Object.entries(node.inputs).filter(([port]) => port !== row.port)) } });
          if (!state.linking || state.linking.node === id) return;
          const link = state.linking;
          state.linking = null;
          rewrite({ ...graphed.nodes, [id]: { ...node, inputs: { ...node.inputs, [row.port]: link } } });
        },
      }, h("i", { class: "dot" }), row.port, h("span", { class: "muted" }, ` ${PORTED[node.type][row.side === "in" ? "inputs" : "outputs"][row.port]}`))),
      Object.entries(node.values).map(([key, value]) => h("div", { class: "value" }, h("span", { class: "muted" }, key), ` ${String(value)}`)),
    );
    return el;
  };

  return h("div", { class: "graph", "data-zone": "3" },
    h("div", { class: "palette" },
      h("span", { class: "label-caps" }, "nodes"),
      Object.keys(PORTED).map((type) => h("button", {
        class: "key",
        onclick: () => {
          const id = String(Math.max(0, ...Object.keys(graphed.nodes).map(Number)) + 1);
          const values = type === "node.asset" ? { asset: Object.keys(view.world).find((slug) => view.world[slug].ontology === "asset" && slug !== subject.slug) } : type === "node.text" ? { text: "" } : {};
          rewrite({ ...graphed.nodes, [id]: { type, at: [40, 20 + Object.keys(graphed.nodes).length * 40], values, inputs: {} } });
        },
      }, `+ ${LABELS[type]}`)),
      h("span", { class: "muted" }, "LiteGraph draws this canvas; ComfyUI runs it"),
    ),
    h("div", { class: "canvas" }, wires, Object.entries(graphed.nodes).map(card)),
  );
};

const takesOf = (view, subject) => {
  const data = view.buffer.data;
  const mine = view.takes.filter((take) => take.asset === subject.slug);
  const entry = view.plan.at(-1);
  if (subject.traits.includes("PARAMETRIC") && Object.hasOwn(OPS, subject.trait.PARAMETRIC.generator)) {
    return h("div", { class: "takes", "data-zone": "3" }, h("p", { class: "muted" }, "An op has no take. The frame that applies it stamps its recipe: change it and that frame goes stale."));
  }
  return h("div", { class: "takes", "data-zone": "3" },
    h("span", { class: "label-caps" }, `takes · ${mine.length}`),
    h("div", { class: "strip" },
      mine.map((take) => h("button", {
        class: `take${take.stamp === entry.stamp ? " kept" : ""}${data.selected.includes(`take.${take.stamp}`) ? " selected" : ""}`,
        title: take.file,
        onclick: () => send("asset/editor/select", { slugs: data.selected.includes(`take.${take.stamp}`) ? [] : [`take.${take.stamp}`] }),
      }, thumb(state.pictures.get(take.stamp), 120), h("span", { class: "code" }, `${take.stamp === entry.stamp ? "● " : ""}${take.stamp.slice(0, 8)}`))),
      !mine.length && h("p", { class: "muted" }, "No take yet. A take is a note on its asset, slugged take.<stamp>: never overwritten, found again by its stamp."),
    ),
  );
};

const inspector = (view) => {
  const data = view.buffer.data;
  const node = data.selected.find((slug) => slug.includes("#"));
  const target = data.selected.find((slug) => Object.hasOwn(view.world, slug)) ?? data.subject;
  const literal = view.world[target];
  const draft = data.draft;
  const dirty = () => Object.keys(active().data.draft).length > 0;
  const changes = () => {
    const held = {};
    for (const [key, value] of Object.entries(active().data.draft)) {
      const [trait, field] = key.split(".");
      (held[trait] ??= {})[field] = value;
    }
    return held;
  };
  const edit = (trait, field, value) => {
    active().data.draft = { ...active().data.draft, [`${trait}.${field}`]: value };
    for (const el of document.querySelectorAll(".saves button")) el.disabled = false;
    wire();
  };

  if (node) {
    const id = node.split("#")[1];
    const subject = view.world[data.subject];
    const held = subject.trait.GRAPHED.nodes[id];
    const set = (key, value) => put(subject.slug, { GRAPHED: { nodes: { ...subject.trait.GRAPHED.nodes, [id]: { ...held, values: { ...held.values, [key]: value } } } } });
    return h("aside", { class: "inspector", "data-zone": "2" },
      h("h3", null, LABELS[held.type]), h("div", { class: "muted code" }, `${held.type} · node ${id}`),
      Object.entries(PORTED[held.type].values).map(([key, schema]) => h("label", { class: "row" }, h("span", { class: "name" }, key),
        key === "asset"
          ? h("select", { class: "field", onchange: (event) => set(key, event.target.value) }, Object.values(view.world).filter((one) => one.ontology === "asset" && one.slug !== subject.slug).map((one) => h("option", { selected: one.slug === held.values[key] }, one.slug)))
          : h(schema.type === "string" ? "textarea" : "input", { class: "field", type: schema.type === "string" ? null : "number", value: held.values[key] ?? "", onchange: (event) => set(key, schema.type === "string" ? event.target.value : Number(event.target.value)) }))),
      h("div", { class: "saves" },
        h("button", { class: "key", onclick: () => put(subject.slug, { GRAPHED: { output: { node: id, port: Object.keys(PORTED[held.type].outputs)[0] } } }) }, "make it the output"),
        h("button", { class: "key", onclick: () => put(subject.slug, { GRAPHED: { nodes: Object.fromEntries(Object.entries(subject.trait.GRAPHED.nodes).filter(([one]) => one !== id).map(([one, other]) => [one, { ...other, inputs: Object.fromEntries(Object.entries(other.inputs).filter(([, link]) => link.node !== id)) }])) } }) }, "remove"),
      ),
    );
  }

  const section = (trait) => {
    const schema = JSON.parse(JSON.stringify(schematics.TRAITS[trait]));
    return h("section", null,
      h("div", { class: "label-caps" }, trait),
      Object.entries(schema.properties).filter(([field]) => trait !== "PLACED" || Object.hasOwn(schematics.INPUTS.move, field)).map(([field, property]) => {
        const owner = fold.owner(view.literals, view.lens, target, trait, field);
        const value = Object.hasOwn(draft, `${trait}.${field}`) ? draft[`${trait}.${field}`] : literal.trait[trait][field];
        return h("label", { class: `row${owner ? " owned" : ""}`, title: property.description ?? "" },
          h("span", { class: "name" }, field, owner && h("em", { class: "owner", title: `replaced by the decision ${owner}; a save writes there` }, owner),
            trait === "HALLUCINATED" && field === "seed" && h("button", { class: "key", title: "re-roll (Q3)", onclick: (event) => (event.preventDefault(), put(target, { HALLUCINATED: { seed: (literal.trait.HALLUCINATED.seed ?? 0) + 1 } })) }, "⟳")),
          control(property, value, (next) => edit(trait, field, next)),
        );
      }),
    );
  };

  return h("aside", { class: "inspector", "data-zone": "2" },
    h("h3", null, literal.trait.LABELED.name),
    h("div", { class: "muted code" }, `${literal.ontology} · ${literal.slug}`),
    literal.traits.filter((trait) => Object.hasOwn(schematics.TRAITS, trait)).map(section),
    h("div", { class: "saves" },
      h("button", { class: "key primary", disabled: !dirty(), onclick: async () => (await put(target, changes()), write({ draft: {} }), refresh()) }, "save"),
      view.lens.cut && h("button", { class: "key", disabled: !dirty(), title: "a new decision in the lens' cut", onclick: () => decide(target, changes()) }, "decide ▸"),
    ),
    h("p", { class: "muted small" }, "A save writes each field at its owner: the decision that replaces it under the lens, else the literal."),
  );
};

const editor = (subject) => ({ subject, trail: [], selected: [], playhead: 0, canvas: { x: 0, y: 0, scale: 1 }, draft: {}, undo: [] });

const assetEditor = (view) => {
  const data = view.buffer.data;
  const subject = view.world[data.subject];
  const picked = data.selected.find((slug) => slug.startsWith("take."));
  const entry = view.plan.at(-1);
  const screen = picked ? { picture: state.pictures.get(picked.slice(5)), dim: false, mark: "kept", entry } : shown(entry, view.takes);
  state.screen = screen;
  const op = subject.traits.includes("PARAMETRIC") && Object.hasOwn(OPS, subject.trait.PARAMETRIC.generator);
  if (op) state.screen = { picture: null, dim: false, mark: null, entry };
  const stage = subject.traits.includes("FRAMED") ? timeline(view, subject) : subject.traits.includes("GRAPHED") ? graph(view, subject) : takesOf(view, subject);
  const reaching = view.cuts.filter((cut) => [...fold.reach(view.literals, cut.trait.SEQUENCED.subject)].includes(data.subject));
  const lens = h("div", { class: "lens", title: "the world this editor shows and writes into" },
    h("span", { class: "label-caps" }, "lens"),
    h("select", { class: "field", onchange: (event) => (write({ cut: event.target.value || undefined, upto: undefined, draft: {} }), refresh()) },
      h("option", { value: "" }, "the literals"),
      reaching.map((cut) => h("option", { value: cut.slug, selected: cut.slug === data.cut }, cut.slug))),
    view.lens.cut && h("select", { class: "field", onchange: (event) => (write({ upto: event.target.value === "" ? undefined : Number(event.target.value) }), refresh()) },
      h("option", { value: "", selected: data.upto === undefined }, "every decision"),
      fold.order(view.literals[view.lens.cut]).map((slug, index) => h("option", { value: index, selected: data.upto === index }, `upto ${index}`))),
  );

  return h("section", { class: "surface asset-editor", "data-zone": "1" },
    h("header", { class: "bar" },
      h("nav", { class: "crumbs" },
        data.trail.flatMap((slug, index) => [h("button", { class: "crumb", onclick: () => send("asset/editor/ascend", { to: index }) }, slug), h("span", { class: "muted" }, "›")]),
        h("b", null, data.subject), h("span", { class: "muted code" }, ` ${fold.recipe(subject)}`)),
      lens,
      data.undo.length > 0 && h("button", { class: "key", title: data.undo[0].words, onclick: undo }, "undo"),
      !op && status(view.plan, { asset: data.subject, ...view.lens }),
    ),
    h("div", { class: "cols" },
      h("aside", { class: "tree", "data-zone": "2" },
        h("div", { class: "label-caps" }, "assets"),
        view.tree.map((entry) => {
          const use = entry.use && view.world[entry.use];
          const here = entry.depth === 0 ? entry.asset === (data.trail[0] ?? data.subject) : data.selected.includes(entry.use);
          return h("div", {
            class: `leafrow${here ? " selected" : ""}${use && !use.trait.PLACED.active ? " held" : ""}`,
            style: { paddingLeft: `${0.5 + entry.depth * 0.9}rem` },
            draggable: "true",
            ondragstart: (event) => event.dataTransfer.setData("text/plain", entry.asset),
            onclick: (event) => {
              if (entry.depth === 0) return send("asset/editor/open", { slug: entry.asset });
              if (event.detail === 2) return send("asset/editor/descend", { use: entry.use });
              send("asset/editor/select", { slugs: [entry.use] });
            },
          }, glyph(view.plans.get(entry.asset)), " ", use ? use.trait.PLACED.name : entry.asset, use && h("span", { class: "muted" }, ` ← ${entry.asset}`));
        }),
        h("p", { class: "muted small" }, "Drag an asset onto a track. Click a root to open it; double-click a use to descend."),
      ),
      h("main", { class: "stage" }, viewer(state.screen, picked && `the take ${picked.slice(5)}`), stage),
      inspector(view),
    ),
  );
};

const undo = async () => {
  const [last, ...rest] = active().data.undo;
  write({ undo: rest }, true);
  for (const one of last.writes) await send(one.route, one.input, true);
};

const crossfade = async () => {
  const view = state.view;
  const picked = view.buffer.data.selected.map((slug) => view.world[slug]).filter((one) => one && one.ontology === "use" && !one.traits.includes("JOINED"));
  if (picked.length !== 2) return (logged("asset/editor", "x", {}, "select two clips of one track, the later over the earlier"), wire());
  const [first, later] = picked.map((use) => use.trait.PLACED).sort((a, b) => a.at - b.at);
  const overlap = first.at + first.span.duration - later.at;
  if (first.track !== later.track || overlap <= 0) return (logged("asset/editor", "x", {}, `${later.name} does not overlap ${first.name} — drag it over, then x`), wire());
  const op = Object.values(view.world).find((one) => one.traits.includes("PARAMETRIC") && one.trait.PARAMETRIC.generator === "op.crossfade");
  if (!op) await send("vega/asset", { slug: "crossfade", name: "Crossfade", parametric: { generator: "op.crossfade", params: {} }, symbols: ["source.generated"] });
  const taken = fold.uses(view.world, first.layer).map((use) => use.trait.PLACED.name);
  const name = Array.from({ length: 99 }, (_, n) => `crossfade.${n}`).find((one) => !taken.includes(one));
  await send("vega/use", { layer: first.layer, name, ref: op ? op.slug : "crossfade", track: first.track, at: later.at, span: { start: 0, duration: overlap }, active: true, joins: [first.name, later.name], symbols: ["op.crossfade"] });
};

// ---------------------------------------------------------------- cut/editor

const cutEditor = (view) => {
  const data = view.buffer.data;
  const cut = view.literals[data.cut];
  const sequenced = cut.trait.SEQUENCED;
  const order = fold.order(cut);
  const upto = data.upto ?? order.length;
  const compare = data.compare ?? Math.max(upto - 1, 0);
  const picked = data.selected[0] ?? order[upto - 1];
  state.screen = { ...shown(view.plan.at(-1), view.takes), compare: shown(view.compared.at(-1), view.takes) };

  const line = () => h("div", {
    class: "upto",
    title: "drag: how many decisions are folded",
    onpointerdown: (event) => {
      const list = event.currentTarget.parentElement;
      let next = upto;
      drag(event, (dx, dy, now) => {
        const rows = [...list.querySelectorAll(".decision")];
        next = rows.filter((row) => row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2 < now.clientY).length;
        for (const [index, row] of rows.entries()) row.classList.toggle("beyond", index >= next);
      }, (moved) => moved && send("cut/editor/upto", { upto: next }));
    },
  }, h("span", null, `upto ${upto}`));

  const rows = [];
  if (upto === 0) rows.push(line());
  for (const section of sequenced.sections) {
    rows.push(h("div", { class: "label-caps section" }, section.name));
    for (const slug of section.decisions) {
      const index = order.indexOf(slug);
      const one = view.literals[slug];
      rows.push(h("div", {
        class: `decision${picked === slug ? " selected" : ""}${index >= upto ? " beyond" : ""}${sequenced.off.includes(slug) ? " off" : ""}`,
        draggable: "true",
        ondragstart: (event) => event.dataTransfer.setData("text/plain", slug),
        ondragover: (event) => event.preventDefault(),
        ondrop: (event) => {
          event.preventDefault();
          const moved = event.dataTransfer.getData("text/plain");
          if (!moved || moved === slug) return;
          const without = sequenced.sections.map((held) => ({ ...held, decisions: held.decisions.filter((other) => other !== moved) }));
          const next = without.map((held) => (held.name === section.name ? { ...held, decisions: held.decisions.flatMap((other) => (other === slug ? [moved, other] : [other])) } : held));
          send("vega/cut", { slug: cut.slug, subject: sequenced.subject, sections: next });
        },
        onclick: () => send("cut/editor/select", { slugs: [slug] }),
      },
        h("input", {
          type: "checkbox",
          checked: !sequenced.off.includes(slug),
          title: "held on or off",
          onclick: (event) => event.stopPropagation(),
          onchange: () => send("vega/cut", { slug: cut.slug, subject: sequenced.subject, off: sequenced.off.includes(slug) ? sequenced.off.filter((other) => other !== slug) : [...sequenced.off, slug] }),
        }),
        h("span", { class: "name" }, one.trait.LABELED.name),
        h("span", { class: "muted code" }, `→ ${one.trait.DECIDED.target}`),
      ));
      if (index + 1 === upto) rows.push(line());
    }
  }

  const drafting = Object.hasOwn(data.draft, "target");
  const targets = [...fold.reach(view.literals, sequenced.subject), ...Object.values(view.literals).filter((one) => one.ontology === "use").map((one) => one.slug)];
  const begin = () => {
    const target = targets[0];
    const trait = view.literals[target].traits.find((one) => Object.hasOwn(schematics.TRAITS, one));
    write({ draft: { target, trait, field: Object.keys(JSON.parse(JSON.stringify(schematics.TRAITS[trait])).properties)[0], value: undefined }, selected: [] });
    refresh();
  };

  const form = () => {
    const draft = data.draft;
    const literal = view.literals[draft.target];
    const traits = literal.traits.filter((one) => Object.hasOwn(schematics.TRAITS, one));
    const properties = JSON.parse(JSON.stringify(schematics.TRAITS[draft.trait])).properties;
    const again = (patch) => (write({ draft: { ...draft, ...patch } }), refresh());
    const value = draft.value === undefined ? view.world[draft.target].trait[draft.trait][draft.field] : draft.value;
    return h("aside", { class: "inspector", "data-zone": "2" },
      h("h3", null, "a new decision"),
      h("label", { class: "row" }, h("span", { class: "name" }, "target"), h("select", { class: "field", onchange: (event) => {
        const trait = view.literals[event.target.value].traits.find((one) => Object.hasOwn(schematics.TRAITS, one));
        again({ target: event.target.value, trait, field: Object.keys(JSON.parse(JSON.stringify(schematics.TRAITS[trait])).properties)[0], value: undefined });
      } }, targets.map((slug) => h("option", { selected: slug === draft.target }, slug)))),
      h("label", { class: "row" }, h("span", { class: "name" }, "trait"), h("select", { class: "field", onchange: (event) => again({ trait: event.target.value, field: Object.keys(JSON.parse(JSON.stringify(schematics.TRAITS[event.target.value])).properties)[0], value: undefined }) }, traits.map((one) => h("option", { selected: one === draft.trait }, one)))),
      h("label", { class: "row" }, h("span", { class: "name" }, "field"), h("select", { class: "field", onchange: (event) => again({ field: event.target.value, value: undefined }) }, Object.keys(properties).map((one) => h("option", { selected: one === draft.field }, one)))),
      h("label", { class: "row" }, h("span", { class: "name" }, "becomes"), control(properties[draft.field], value, (next) => ((active().data.draft = { ...active().data.draft, value: next }), wire()))),
      h("div", { class: "saves" },
        h("button", { class: "key primary", onclick: async () => {
          const held = active().data.draft;
          await decide(held.target, { [held.trait]: { [held.field]: held.value === undefined ? value : held.value } });
        } }, "decide ▸"),
        h("button", { class: "key", onclick: () => (write({ draft: {} }), refresh()) }, "discard"),
      ),
      h("p", { class: "muted small" }, "A decision replaces fields of a trait its target holds; what it leaves out stays. It is sequenced last in this cut."),
    );
  };

  const about = () => {
    if (!picked) return h("aside", { class: "inspector", "data-zone": "2" }, h("p", { class: "muted" }, "No decision is folded. Drag the upto line down."));
    const one = view.literals[picked];
    const decided = one.trait.DECIDED;
    const before = fold.fold(view.literals, { cut: cut.slug, upto: order.indexOf(picked) });
    const notes = one.traits.includes("ANNOTATED") ? one.trait.ANNOTATED.notes : [];
    const rewrite = (trait, field, value) => (write({ draft: {} }, true), send("vega/decision", { slug: picked, target: decided.target, trait: { ...decided.trait, [trait]: { ...decided.trait[trait], [field]: value } } }));
    return h("aside", { class: "inspector", "data-zone": "2" },
      h("h3", null, one.trait.LABELED.name),
      h("div", { class: "muted code" }, `decision · ${picked}`),
      h("div", { class: "row" }, h("span", { class: "name" }, "target"), h("span", { class: "code" }, decided.target)),
      Object.entries(decided.trait).map(([trait, fields]) => h("section", null,
        h("div", { class: "label-caps" }, trait),
        Object.entries(fields).map(([field, value]) => h("div", { class: "replaced" },
          h("span", { class: "name" }, field),
          h("div", { class: "minus" }, "− ", typeof before[decided.target].trait[trait][field] === "string" ? before[decided.target].trait[trait][field] : JSON.stringify(before[decided.target].trait[trait][field])),
          h("div", { class: "plus" }, "+ ", control(JSON.parse(JSON.stringify(schematics.TRAITS[trait])).properties[field], value, (next) => ((active().data.draft = { trait, field, value: next }), document.querySelector(".saves button").removeAttribute("disabled"), wire()))),
        )),
      )),
      h("div", { class: "saves" }, h("button", { class: "key primary", disabled: true, onclick: () => rewrite(active().data.draft.trait, active().data.draft.field, active().data.draft.value) }, "save")),
      h("section", null,
        h("div", { class: "label-caps" }, "notes"),
        notes.map((note) => h("p", { class: "note" }, note.text)),
        h("input", { class: "field", placeholder: "why — enter adds it", onkeydown: (event) => event.key === "Enter" && event.target.value && send("vega/decision", { slug: picked, target: decided.target, trait: decided.trait, notes: [...notes, { text: event.target.value }] }) }),
      ),
    );
  };

  const recipes = Object.entries(Object.groupBy(view.touched, (slug) => fold.recipe(view.literals[slug]))).map(([recipe, held]) => `${held.length} ${recipe.toLowerCase()}`);
  return h("section", { class: "surface cut-editor", "data-zone": "1" },
    h("header", { class: "bar" },
      h("b", null, data.cut), h("span", { class: "muted" }, ` subject ${sequenced.subject}`),
      h("span", { class: "muted code" }, `upto ${upto} of ${order.length}`),
      status(view.plan, { asset: sequenced.subject, cut: data.cut, upto: data.upto }),
    ),
    h("div", { class: "cols" },
      h("aside", { class: "decisions", "data-zone": "2" }, rows, h("button", { class: "key add", onclick: begin }, "+ decision"),
        h("p", { class: "muted small" }, "Drag the upto line. The box holds a decision off. Drag a decision onto another to reorder.")),
      h("main", { class: "stage" },
        viewer(state.comparing ? state.screen.compare : state.screen, state.comparing ? `compare · ${sequenced.subject} at upto ${compare}` : `${sequenced.subject} at upto ${upto}`),
        h("div", { class: "touches", "data-zone": "3" },
          h("div", { class: "label-caps" }, upto ? `touches · what ${order[upto - 1]} re-renders` : "touches"),
          h("div", { class: "touched" }, view.touched.length ? view.touched.map((slug) => h("span", { class: "chip" }, glyph(view.plan.find((one) => one.asset === slug)), ` ${slug}`)) : h("span", { class: "muted" }, "nothing: no decision is folded, or the last one is held off")),
          h("div", { class: "cost" }, recipes.join(" · "), recipes.length > 0 && h("span", { class: "muted" }, " — the cost before it is paid")),
          h("button", {
            class: "key",
            title: "hold c",
            onpointerdown: () => ((state.comparing = true), refresh()),
            onpointerup: () => ((state.comparing = false), refresh()),
            onpointerleave: () => state.comparing && ((state.comparing = false), refresh()),
          }, `hold c · compare with upto ${compare}`),
        ),
      ),
      drafting ? form() : about(),
    ),
  );
};

// ---------------------------------------------------------------- cut/player

const cutPlayer = (view) => {
  const data = view.buffer.data;
  const cut = view.literals[data.cut];
  const order = fold.order(cut);
  const upto = data.upto ?? order.length;
  const film = view.plan.at(-1);
  state.screen = shown(film, view.takes);
  const missing = view.plan.filter((one) => one.mark !== "kept");
  const two = (n) => String(n).padStart(2, "0");
  return h("section", { class: "surface cut-player", "data-zone": "1" },
    h("div", { class: "player" },
      h("h2", null, cut.trait.LABELED.name),
      viewer(state.screen),
      missing.length > 0 && h("div", { class: "missing" },
        h("span", null, `not rendered: ${cut.trait.SEQUENCED.subject} at upto ${upto}`),
        h("button", { class: "key primary", onclick: () => send("vega/render", { asset: cut.trait.SEQUENCED.subject, cut: data.cut, upto: data.upto }) }, "render ▸")),
      h("nav", { class: "chapters" },
        [{ upto: 0, name: "base" }, ...order.map((slug, index) => ({ upto: index + 1, name: view.literals[slug].trait.LABELED.name, off: cut.trait.SEQUENCED.off.includes(slug) }))].map((chapter) =>
          h("button", { class: `chapter${chapter.upto === upto ? " selected" : ""}${chapter.off ? " off" : ""}`, onclick: () => send("cut/player/chapter", { upto: chapter.upto }) },
            h("span", { class: "code" }, two(chapter.upto)), ` ${chapter.name}`))),
    ),
  );
};

// ---------------------------------------------------------------- asset/import

const probe = async (file) => {
  const url = URL.createObjectURL(file);
  if (file.type.startsWith("image/")) {
    const bitmap = await createImageBitmap(file);
    return { kind: "still", seconds: 0, width: bitmap.width, height: bitmap.height, bitmap };
  }
  const media = document.createElement(file.type.startsWith("audio/") ? "audio" : "video");
  media.muted = true;
  media.src = url;
  await new Promise((done, fail) => ((media.onloadeddata = done), (media.onerror = () => fail(new Error(`"${file.name}" holds no picture and no sound`)))));
  if (media.tagName === "AUDIO") return { kind: "music", seconds: media.duration };
  media.currentTime = Math.min(0.2, media.duration / 2);
  await new Promise((done) => (media.onseeked = done));
  return { kind: "shot", seconds: media.duration, width: media.videoWidth, height: media.videoHeight, bitmap: await createImageBitmap(media) };
};

const receive = async (files) => {
  for (const file of files) {
    state.files.set(file.name, file);
    logged("asset/import", "/files/receive", { path: file.name });
    write({ jobs: [...active().data.jobs, { path: file.name, log: [`received ${Math.round(file.size / 1024)} kB`] }], active: file.name }, true);
    await refresh();
    const job = () => active().data.jobs.find((one) => one.path === file.name);
    try {
      const probed = await probe(file);
      logged("asset/import", "/probe", { path: file.name });
      job().log.push(`${probed.kind} ${probed.seconds.toFixed(1)}s${probed.width ? ` ${probed.width}x${probed.height}` : ""}`);
      const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())).subarray(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      if (probed.bitmap) state.posters.set(hash, { bitmap: probed.bitmap, frames: Math.max(1, Math.round(probed.seconds * RATE)) || 96 });
      const stem = file.name.replace(/\.[^.]+$/, "");
      const slug = stem.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      logged("asset/import", "/commit", { path: file.name });
      await send("vega/asset", { slug, name: stem, sourced: { file: file.name, hash }, symbols: [`kind.${probed.kind}`, "source.camera"] });
      job().asset = slug;
      job().log.push(`minted ${slug} · SOURCED ${hash}`);
    } catch (error) {
      job().log.push(`✕ ${error.message}`);
    }
    await refresh();
  }
};

const assetImport = (view) => {
  const data = view.buffer.data;
  state.screen = null;
  return h("section", { class: "surface asset-import", "data-zone": "1" },
    h("label", {
      class: "drop",
      ondragover: (event) => (event.preventDefault(), event.currentTarget.classList.add("over")),
      ondragleave: (event) => event.currentTarget.classList.remove("over"),
      ondrop: (event) => (event.preventDefault(), receive([...event.dataTransfer.files])),
    },
      h("input", { type: "file", multiple: true, accept: "video/*,image/*,audio/*", onchange: (event) => receive([...event.target.files]) }),
      h("b", null, "Drop footage, stills or sound"),
      h("span", { class: "muted" }, "One SOURCED asset per file: its slug the file's stem, its kind read off its streams, its hash the first 16 hex of the bytes' sha-256."),
    ),
    h("div", { class: "jobs" }, data.jobs.map((job) => h("div", { class: `job${data.active === job.path ? " selected" : ""}`, "data-zone": "2", onclick: () => (write({ active: job.path }), refresh()) },
      h("div", { class: "head" }, h("b", null, job.path), job.asset && h("button", { class: "key primary", onclick: (event) => (event.stopPropagation(), spawn("asset/editor", editor(job.asset)), refresh()) }, `open ${job.asset}`)),
      h("pre", { class: "code" }, job.log.join("\n")),
    ))),
  );
};

// ---------------------------------------------------------------- the frame around the surfaces

const SURFACES = { "asset/editor": assetEditor, "cut/editor": cutEditor, "cut/player": cutPlayer, "asset/import": assetImport };

const derive = async () => {
  const buffer = active();
  const literals = await entities.literal.world();
  const takes = await entities.note.takes();
  const lens = lensOf(buffer);
  const view = { buffer, literals, takes, lens, world: fold.fold(literals, lens) };
  if (buffer.mode === "asset/editor") {
    view.tree = fold.tree(view.world);
    view.plans = new Map();
    for (const root of view.tree.filter((entry) => entry.depth === 0)) for (const one of await fold.plan(view.world, takes, root.asset)) view.plans.set(one.asset, one);
    view.plan = await fold.plan(view.world, takes, buffer.data.subject);
    view.cuts = Object.values(literals).filter((one) => one.ontology === "cut");
  }
  if (buffer.mode === "cut/editor" || buffer.mode === "cut/player") {
    const subject = literals[buffer.data.cut].trait.SEQUENCED.subject;
    const upto = buffer.data.upto ?? fold.order(literals[buffer.data.cut]).length;
    view.plan = await fold.plan(view.world, takes, subject);
    view.touched = await fold.touches(literals, lens, subject);
    view.compared = await fold.plan(fold.fold(literals, { cut: buffer.data.cut, upto: buffer.data.compare ?? Math.max(upto - 1, 0) }), takes, subject);
  }
  return view;
};

const title = (buffer) => `${buffer.mode} · ${buffer.data.subject ?? buffer.data.cut ?? "drops"}`;

const wire = () => {
  const el = document.getElementById("wire");
  const buffer = active();
  el.replaceChildren(
    h("div", { class: "signals" },
      h("div", { class: "label-caps" }, "signals — every gesture ends in one"),
      state.wire.slice(0, 7).map((one) => h("div", { class: `signal${one.fault ? " fault" : ""}` }, h("b", null, one.who), ` ${one.route} `, h("span", { class: "code" }, JSON.stringify(one.input)), one.fault && h("div", { class: "why" }, one.fault))),
    ),
    h("div", { class: "data" }, h("div", { class: "label-caps" }, `buffer.data — ${buffer.mode}`), h("pre", { class: "code" }, JSON.stringify(buffer.data, (key, value) => (key === "undo" ? value.map((one) => one.words) : key === "playhead" ? Math.round(value) : value), 1))),
  );
};

const chrome = () => {
  document.getElementById("tabs").replaceChildren(
    ...state.buffers.map((buffer) => h("button", { class: `tab${buffer.id === state.active ? " selected" : ""}`, onclick: () => ((state.active = buffer.id), (state.playing = false), refresh()) },
      title(buffer),
      state.buffers.length > 1 && h("i", { class: "close", title: "close the buffer", onclick: (event) => {
        event.stopPropagation();
        state.buffers = state.buffers.filter((one) => one.id !== buffer.id);
        if (state.active === buffer.id) state.active = state.buffers[0].id;
        refresh();
      } }, "×"))),
    h("span", { class: "muted" }, "spawn"),
    h("button", { class: "key", onclick: () => (spawn("asset/editor", editor("harbour")), refresh()) }, "asset/editor"),
    h("button", { class: "key", onclick: () => (spawn("cut/editor", { cut: "harbour-cut", upto: undefined, compare: undefined, selected: [], draft: {}, playhead: 0 }), refresh()) }, "cut/editor"),
    h("button", { class: "key", onclick: () => (spawn("cut/player", { cut: "harbour-cut", upto: undefined, playhead: 0 }), refresh()) }, "cut/player"),
    h("button", { class: "key", onclick: () => (spawn("asset/import", { jobs: [], active: undefined, playhead: 0 }), refresh()) }, "asset/import"),
  );
};

const refresh = async () => {
  const view = await derive();
  state.view = view;
  const focus = document.activeElement && document.activeElement.closest && document.activeElement.closest(".timeline, .graph");
  const scroll = [...document.querySelectorAll(".lanes, .canvas, .inspector, .tree, .decisions")].map((el) => [el.className, el.scrollLeft, el.scrollTop]);
  chrome();
  document.getElementById("surface").replaceChildren(SURFACES[view.buffer.mode](view));
  for (const [name, left, top] of scroll) for (const el of document.getElementsByClassName(name)) (el.scrollLeft = left), (el.scrollTop = top);
  if (focus) document.getElementById("surface").focus();
  wire();
};

window.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
  const buffer = active();
  if (event.key === " ") return event.preventDefault(), toggle();
  if (event.key === "Shift") state.spawning = true;
  if (buffer.mode === "cut/editor" && event.key === "c" && !state.comparing) return (state.comparing = true), refresh();
  if (buffer.mode !== "asset/editor") return;
  if (event.key === "x") return crossfade();
  if (event.key === "z" && (event.metaKey || event.ctrlKey) && buffer.data.undo.length) return event.preventDefault(), undo();
  if (event.key === "Escape") return (state.linking = null), send("asset/editor/select", { slugs: [] });
  if (event.key === "Backspace" || event.key === "Delete") {
    const slugs = buffer.data.selected.filter((slug) => Object.hasOwn(state.view.world, slug) && state.view.world[slug].ontology === "use");
    if (slugs.length) send("vega/retract", { slugs }).then(() => send("asset/editor/select", { slugs: [] }));
  }
});

window.addEventListener("keyup", (event) => {
  if (event.key === "Shift") state.spawning = false;
  if (event.key === "c" && state.comparing) (state.comparing = false), refresh();
});

document.getElementById("theme").addEventListener("change", (event) => (document.documentElement.dataset.theme = event.target.value));
document.getElementById("width").addEventListener("change", (event) => (document.getElementById("surface").dataset.width = event.target.value));

spawn("asset/import", { jobs: [], active: undefined, playhead: 0 });
spawn("cut/player", { cut: "harbour-cut", upto: undefined, playhead: 0 });
spawn("cut/editor", { cut: "harbour-cut", upto: undefined, compare: undefined, selected: [], draft: {}, playhead: 0 });
spawn("asset/editor", editor("harbour"));
state.buffers.reverse();
await refresh();
requestAnimationFrame(tick);
