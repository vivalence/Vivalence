export const MEASURES = {
  phone: { ruler: 22, names: 0, T: [20, 22], fx: [20, 24], V: [48, 52], A: [22, 24] },
  desk: { ruler: 22, names: 56, T: [22, 23], fx: [22, 23], V: [52, 56], A: [24, 26] },
};

export const STANDING = ["T", "fx", "V1", "A1"];

export const ORDER = [
  [(track) => track === "T", () => 0],
  [(track) => track === "fx", () => 1],
  [(track) => track.startsWith("V"), (track) => 1000 - Number(track.slice(1))],
  [(track) => track.startsWith("A"), (track) => 2000 + Number(track.slice(1))],
];

export const kind = (track) => track.replace(/[0-9]+$/, "");

export const rank = (track) => ORDER.find(([test]) => test(track))[1](track);

export const lanes = (clips, layout) => {
  const tracks = [...new Set([...STANDING, ...clips.map((clip) => clip.track)])]
    .toSorted((one, other) => rank(one) - rank(other));
  const measures = MEASURES[layout];
  return tracks.reduce(
    (laid, track) => {
      const [height, pitch] = measures[kind(track)];
      return {
        top: laid.top + pitch,
        all: [...laid.all, { track, kind: kind(track), top: laid.top, height }],
      };
    },
    { top: measures.ruler, all: [] },
  ).all;
};

export const BAR = { top: 9, height: 8 };

export const FOLDS = {
  text: {
    top: 18,
    height: 28,
    worked: (clips, selected) => (selected.kind === "text" ? selected : null),
    bars: () => [],
  },
  look: {
    top: 22,
    height: 27,
    worked: (clips, selected) =>
      selected.joins === null
        ? selected
        : clips.find((clip) => selected.joins.includes(clip.name)),
    bars: (clips, worked) =>
      clips.filter((clip) => clip.kind === "op" && clip.joins.includes(worked.name)),
  },
};

export const folded = (clips, tool, selected) => {
  if (selected === null || !Object.hasOwn(FOLDS, tool)) return null;
  const fold = FOLDS[tool];
  const worked = fold.worked(clips, selected);
  if (!worked) return null;
  const bars = fold.bars(clips, worked);
  return {
    worked: worked.slug,
    plain: bars.length > 0,
    lanes: [
      ...bars.slice(0, 1).map((bar) => ({ track: bar.track, kind: "bar", ...BAR })),
      { track: worked.track, kind: kind(worked.track), top: fold.top, height: fold.height },
    ],
    slugs: [
      ...clips
        .filter((clip) => clip.track === worked.track && clip.joins === null)
        .map((clip) => clip.slug),
      ...bars.map((bar) => bar.slug),
    ],
  };
};
