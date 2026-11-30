import { untrack } from "svelte";
import { keyed } from "../../../../../domain/vega/fold.js";
import { adjusted, blended, composed, LOOKS, matrix } from "../../../../../domain/vega/looks.js";
import { glyphs, steps, STYLES } from "../../../../../domain/vega/glyphs.js";

export const DRIFT = 0.08;

export const DEPTH = { V: 0, T: 1, fx: 2 };

export const PICTURES = [
  [(clip, session) => parametric(session, clip.ref).generator === "title", "text"],
  [(clip) => clip.take === null, "absent"],
  [(clip) => clip.take.seconds > 0, "movie"],
  [() => true, "still"],
];

export const GRADE = { filter: "none", amount: 1, saturation: 1, contrast: 1, brightness: 0 };

export const parametric = (session, slug) =>
  session.world[slug].traits.includes("PARAMETRIC")
    ? session.world[slug].trait.PARAMETRIC
    : { generator: null, params: {} };

export const stacked = (one, other) =>
  DEPTH[one.lane] - DEPTH[other.lane] ||
  Number(one.track.slice(1)) - Number(other.track.slice(1)) ||
  one.at - other.at;

export function monitor(session) {
  const pictureNodes = [];
  const soundNodes = [];
  const started = new Map();
  const wanted = new Map();
  const pictureSlots = [];
  const soundSlots = [];

  const under = (clip) =>
    clip.live && clip.at <= session.playhead && session.playhead < clip.at + clip.duration;

  const inside = (clip) => session.playhead - clip.at;

  const seconds = (clip) => {
    const span = clip.placed.span;
    const along = inside(clip) * clip.placed.speed;
    const frame = clip.placed.reversed
      ? span.start + span.duration - 1 - along
      : span.start + along;
    return Math.max(0, frame) / session.frame.rate;
  };

  const posed = (clip) => {
    const stored = session.world[clip.slug].trait.PLACED.pose;
    const style = STYLES[parametric(session, clip.ref).params.style];
    const pose = stored === undefined && clip.lane === "T"
      ? { ...clip.placed.pose, ...style.pose }
      : clip.placed.pose;
    return {
      ...pose,
      x: keyed(clip.placed.keys, "pose.x", inside(clip), pose.x),
      y: keyed(clip.placed.keys, "pose.y", inside(clip), pose.y),
      scale: keyed(clip.placed.keys, "pose.scale", inside(clip), pose.scale),
      turn: keyed(clip.placed.keys, "pose.turn", inside(clip), pose.turn),
      opacity: keyed(clip.placed.keys, "pose.opacity", inside(clip), pose.opacity),
    };
  };

  const framed = (pose, width, height) => {
    const left = (pose.x * session.frame.width - width / 2) / session.frame.width;
    const top = (pose.y * session.frame.height - height / 2) / session.frame.height;
    return [
      `left: ${left * 100}%`,
      `top: ${top * 100}%`,
      `width: ${(width / session.frame.width) * 100}%`,
      `height: ${(height / session.frame.height) * 100}%`,
      `transform: scale(${pose.scale}) rotate(${pose.turn}deg)`,
      `opacity: ${pose.opacity}`,
      `mix-blend-mode: ${pose.blend}`,
    ];
  };

  const cropped = (clip) => {
    const crop = clip.placed.crop;
    const pose = posed(clip);
    const shown = (clip.take.width * crop.width) / (clip.take.height * crop.height);
    const room = session.frame.width / session.frame.height;
    const width = Math.min(1, shown / room) * session.frame.width;
    const height = Math.min(1, room / shown) * session.frame.height;
    const whole = { width: width / crop.width, height: height / crop.height };
    const centre = { x: crop.x + crop.width / 2, y: crop.y + crop.height / 2 };
    const inset = [
      crop.y,
      1 - crop.x - crop.width,
      1 - crop.y - crop.height,
      crop.x,
    ].map((side) => `${side * 100}%`);
    return [
      ...framed(
        {
          ...pose,
          x: pose.x + ((0.5 - centre.x) * whole.width) / session.frame.width,
          y: pose.y + ((0.5 - centre.y) * whole.height) / session.frame.height,
        },
        whole.width,
        whole.height,
      ),
      `transform-origin: ${centre.x * 100}% ${centre.y * 100}%`,
      `clip-path: inset(${inset.join(" ")})`,
    ].join("; ");
  };

  const graded = (clip) => {
    const looks = session.clips.filter((op) =>
      op.joins !== null && under(op) && op.joins.includes(clip.name) &&
      parametric(session, op.ref).generator === "op.grade"
    );
    if (!looks.length) return null;
    return matrix(
      looks
        .map((op) => {
          const params = { ...GRADE, ...parametric(session, op.ref).params, ...op.placed.params };
          const amount = keyed(op.placed.keys, "params.amount", inside(op), params.amount);
          return blended(composed(LOOKS[params.filter], adjusted(params)), amount);
        })
        .reduce((first, second) => composed(first, second)),
    );
  };

  const written = (clip) => {
    const params = parametric(session, clip.ref).params;
    const box = { width: session.frame.width, height: session.frame.height };
    const block = glyphs(params, box);
    const step = steps(params, box, Math.max(clip.duration, 1))
      .findLast((one) => one.at <= inside(clip));
    return { svg: step.svg, style: framed(posed(clip), block.width, block.height).join("; ") };
  };

  const DRAWN = {
    text: (clip) => ({ address: null, ...written(clip) }),
    absent: () => ({ address: null, svg: null, style: "inset: 0" }),
    movie: (clip) => ({ address: session.address(clip.take.id), svg: null, style: cropped(clip) }),
    still: (clip) => ({ address: session.address(clip.take.id), svg: null, style: cropped(clip) }),
  };

  const pictures = $derived(
    session.clips
      .filter((clip) => clip.joins === null && clip.lane !== "A" && under(clip))
      .toSorted(stacked)
      .map((clip, depth) => {
        const kind = PICTURES.find(([test]) => test(clip, session))[1];
        return {
          slug: clip.slug,
          name: clip.name,
          ref: clip.ref,
          lane: clip.lane,
          kind,
          depth,
          seconds: seconds(clip),
          rate: clip.placed.speed,
          reversed: clip.placed.reversed,
          filter: graded(clip),
          dim: clip.mark === "stale",
          mark: clip.mark,
          ...DRAWN[kind](clip),
        };
      }),
  );

  const sounds = $derived(
    session.clips
      .filter((clip) => clip.joins === null && clip.take !== null && clip.take.sounds === true)
      .filter((clip) => !clip.placed.reversed && under(clip))
      .map((clip) => ({
        slug: clip.slug,
        at: clip.at,
        start: clip.placed.span.start / session.frame.rate,
        address: session.address(clip.take.id),
        seconds: seconds(clip),
        rate: clip.placed.speed,
        reversed: false,
        level: keyed(clip.placed.keys, "volume", inside(clip), clip.placed.volume),
      })),
  );

  const pooled = (slots, items) => {
    const present = new Set(items.map((item) => item.slug));
    for (const [index, slug] of slots.entries()) if (!present.has(slug)) slots[index] = null;
    for (const item of items) {
      if (slots.includes(item.slug)) continue;
      const free = slots.indexOf(null);
      if (free === -1) slots.push(item.slug);
      else slots[free] = item.slug;
    }
    return slots.map((slug) => items.find((item) => item.slug === slug) ?? null);
  };

  const pool = $derived(pooled(pictureSlots, pictures));
  const voices = $derived(pooled(soundSlots, sounds));

  const lead = () =>
    voices
      .map((item, index) => ({ item, node: soundNodes[index] }))
      .filter(({ item, node }) => item !== null && node !== undefined && started.has(node))
      .filter(({ node }) => !node.paused && !node.seeking && node.readyState >= 3)
      .toSorted((one, other) => started.get(one.node) - started.get(other.node))
      .map(({ node }) => node)[0] ?? null;

  const heard = () => {
    const node = lead();
    if (node === null) return null;
    const item = voices[soundNodes.indexOf(node)];
    return item.at + ((node.currentTime - item.start) / item.rate) * session.frame.rate;
  };

  const placed = (node) => {
    if (!node.seeking) node.currentTime = wanted.get(node);
  };

  const settle = (node, item, playing) => {
    wanted.set(node, item.seconds);
    if (node.dataset.src !== item.address) {
      node.dataset.src = item.address;
      node.src = item.address;
      started.delete(node);
    }
    node.playbackRate = item.rate;
    const off = Math.abs(node.currentTime - item.seconds);
    const moving = playing && !item.reversed;
    if (!moving && off > 0.001) placed(node);
    if (moving && off > DRIFT && !node.seeking && node !== lead()) placed(node);
    if (moving && node.paused) {
      node.play()
        .then(() => started.has(node) || started.set(node, performance.now()))
        .catch(() => started.delete(node));
    }
    if (!moving && !node.paused) node.pause();
  };

  const quiet = (node) => {
    if (!node.paused) node.pause();
    started.delete(node);
  };

  const attached = (node) => {
    const caught = () => {
      if (!wanted.has(node) || !node.paused) return;
      if (Math.abs(node.currentTime - wanted.get(node)) > 0.001) placed(node);
    };
    node.addEventListener("loadedmetadata", caught);
    node.addEventListener("seeked", caught);
    return () => {
      node.removeEventListener("loadedmetadata", caught);
      node.removeEventListener("seeked", caught);
      wanted.delete(node);
      started.delete(node);
    };
  };

  $effect(() => {
    const playing = session.playing;
    for (const [index, item] of pool.entries()) {
      const node = pictureNodes[index];
      if (node === undefined) continue;
      if (item === null || item.kind !== "movie") quiet(node);
      else settle(node, item, playing);
    }
    for (const [index, item] of voices.entries()) {
      const node = soundNodes[index];
      if (node === undefined) continue;
      if (item === null) quiet(node);
      else {
        node.volume = Math.min(1, item.level);
        settle(node, item, playing);
      }
    }
  });

  $effect(() => {
    if (!session.playing) return;
    const last = untrack(() => ({ frame: session.playhead, time: performance.now() }));
    let handle = requestAnimationFrame(function tick(now) {
      const frame = heard() ?? last.frame + ((now - last.time) / 1000) * session.frame.rate;
      last.frame = frame;
      last.time = now;
      if (frame >= session.length) {
        session.advance(session.length);
        session.pause();
        return;
      }
      session.advance(Math.floor(frame));
      handle = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(handle);
  });

  return {
    get pictures() {
      return pictures;
    },
    get sounds() {
      return sounds;
    },
    get pool() {
      return pool;
    },
    get voices() {
      return voices;
    },
    get main() {
      return pictures.findLast((picture) => picture.lane === "V") ?? null;
    },
    get clock() {
      return lead() === null ? "time" : "sound";
    },
    picture: (node, index) => {
      pictureNodes[index] = node;
      const detach = attached(node);
      return {
        destroy: () => {
          detach();
          delete pictureNodes[index];
        },
      };
    },
    sound: (node, index) => {
      soundNodes[index] = node;
      const detach = attached(node);
      return {
        destroy: () => {
          detach();
          delete soundNodes[index];
        },
      };
    },
  };
}
