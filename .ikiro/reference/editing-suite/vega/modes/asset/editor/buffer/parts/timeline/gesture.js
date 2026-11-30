export const EDGE = 12;

export const SLOP = 8;

export const zone = (element, event) => {
  const box = element.getBoundingClientRect();
  const x = event.clientX - box.left;
  if (box.width < EDGE * 3) return "body";
  if (x < EDGE) return "start";
  if (x > box.width - EDGE) return "end";
  return "body";
};

export const trimmed = (rate, clip, delta, edge) => {
  const speed = clip.placed.speed;
  const span = clip.placed.span;
  const room = clip.take !== null && clip.take.seconds > 0
    ? Math.round(clip.take.seconds * rate)
    : Infinity;
  if (edge === "end") {
    const duration = Math.min(
      Math.max(1, Math.round((clip.duration + delta) * speed)),
      room - span.start,
    );
    return { slug: clip.slug, span: { start: span.start, duration }, at: clip.placed.at };
  }
  const shift = Math.min(Math.max(Math.round(delta * speed), -span.start), span.duration - 1);
  return {
    slug: clip.slug,
    span: { start: span.start + shift, duration: span.duration - shift },
    at: follows(clip) ? clip.placed.at : clip.placed.at + Math.round(shift / speed),
  };
};

export const follows = (clip) => clip.placed.from !== undefined && clip.placed.from.edge === "end";

export const chained = (clips, clip, track) =>
  clips
    .filter((other) => other.track === track && other.joins === null && other.placed.active)
    .filter((other) =>
      other.slug === clip.slug ||
      follows(other) ||
      clips.some((next) => follows(next) && next.placed.from.use === other.name)
    )
    .toSorted((one, other) => one.at - other.at);

export const moved = (clips, clip, delta, track) => {
  const from = clip.placed.from === undefined ? null : clip.placed.from;
  const along = [{ slug: clip.slug, at: clip.placed.at + delta, from, track }];
  const chain = chained(clips, clip, clip.track);
  const alone = chain.length < 2 || !chain.some((one) => one.slug === clip.slug);
  if (track !== clip.track || alone) return along;
  const others = chain.filter((other) => other.slug !== clip.slug);
  const centre = clip.at + delta + clip.duration / 2;
  const index = others.filter((other) => other.at + other.duration / 2 < centre).length;
  const order = [
    ...others.slice(0, index),
    chain.find((one) => one.slug === clip.slug),
    ...others.slice(index),
  ];
  if (order.every((one, position) => one.slug === chain[position].slug)) return along;
  const head = chain[0];
  return order
    .map((one, position) => ({
      slug: one.slug,
      track,
      from: position === 0
        ? head.placed.from === undefined ? null : head.placed.from
        : { use: order[position - 1].name, edge: "end" },
      at: position === 0
        ? head.placed.at
        : follows(one) && one.slug !== clip.slug
        ? one.placed.at
        : 0,
    }))
    .filter((write) => {
      const one = clips.find((other) => other.slug === write.slug);
      const before = one.placed.from === undefined ? null : one.placed.from;
      return write.at !== one.placed.at || JSON.stringify(write.from) !== JSON.stringify(before);
    });
};
