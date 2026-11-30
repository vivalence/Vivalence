import { fromm, Pattern, shape, Signal, steer, Vector } from "@vivalence/typology";
import { candidates, ctx as die, matching } from "./candidates.probe.js";

const applied = Pattern.prototype.apply;
Pattern.prototype.apply = function (signal) {
  const match = applied.call(this, signal);
  if (match && this.query) match.query = this.query;
  return match;
};

const stickers = new Vector()
  .open(
    { nature: "buffer/:buffer", valence: "a buffer of this thread", query: { ":buffer": "buffer" } },
    async (ctx) => {
      const held = await stuck(ctx, "buffer", ctx.params.buffer);
      if (held.length === 0) throw new Error(`no buffer for ${ctx.params.buffer}`);
      ctx.turn.buffers.push(...held.map((candidate) => candidate.id));
    },
  )
  .open({ nature: "mode/(.*)", valence: "a mode", query: { "*": "mode" } }, async (ctx) => {
    const [held, ...others] = await stuck(ctx, "mode", fromm.params(ctx.params).path.absolute.slice(1));
    if (held === undefined || others.length > 0) throw new Error(`${others.length + (held === undefined ? 0 : 1)} modes, one is needed`);
    ctx.turn.modes.push(held.id);
  })
  .open({ nature: "primer/(.*)", valence: "a primer", query: { "*": "primer" } }, (ctx) => {
    ctx.turn.primers.push(fromm.params(ctx.params).path.absolute);
  });

const offered = async (ctx, completer, typed) =>
  matching(await steer.dispatch.execute(candidates, { ...ctx, input: { typed } }, new Signal(completer)), typed);

const RANGE = /^(-?\d*):(-?\d*)$/;
const POSITION = /^-\d+$/;

const TERMS = [
  [
    (term) => RANGE.test(term),
    (answer, term) => {
      const [, from, to] = term.match(RANGE);
      return answer.candidates
        .slice(from === "" ? 0 : Number(from), to === "" ? answer.candidates.length : Number(to))
        .map((candidate) => ({ ...candidate, matched: [{ by: "range", key: "position", score: 1 }] }));
    },
  ],
  [
    (term) => POSITION.test(term),
    (answer, term) =>
      answer.candidates
        .slice(Number(term))
        .slice(0, 1)
        .map((candidate) => ({ ...candidate, matched: [{ by: "position", key: "position", score: 1 }] })),
  ],
  [() => true, (answer, term) => matching(answer, term).candidates],
];

const stuck = async (ctx, completer, typed) => {
  const answer = await steer.dispatch.execute(candidates, { ...ctx, input: { typed } }, new Signal(completer));
  return typed.split(",").flatMap((term) => TERMS.find(([test]) => test(term))[1](answer, term));
};

const STICKER = /(?<=^|\s)@([\w.-]+(?:\/[\w.:,-]+)*\/?)/g;
const stripped = JSON.parse(JSON.stringify(shape.strip(stickers)));

const asked = (draft, cursor) => {
  const token = [...draft.matchAll(STICKER)].find((held) => held.index <= cursor && cursor <= held.index + held[0].length);
  if (token === undefined) return null;
  const [key, ...rest] = token[1].split("/");
  if (!(key in stripped.branches) || rest.length === 0) return null;
  const [parameter] = Object.values(stripped.branches[key].branches);
  return { from: token.index, to: token.index + token[0].length, key, completer: Object.values(parameter.effect.query)[0], typed: rest.join("/") };
};

const WRITTEN = [
  [(candidate) => candidate.candidate === "signature", (candidate) => candidate.reference.slice(1)],
  [(candidate) => candidate.candidate === "member", (candidate) => String(candidate.value)],
  [(candidate) => "reference" in candidate, (candidate) => candidate.reference.slice(1)],
  [(candidate) => "slug" in candidate, (candidate) => candidate.slug],
  [() => true, (candidate) => candidate.id],
];
const written = (candidate) => WRITTEN.find(([test]) => test(candidate))[1](candidate);

const picked = (draft, ask, candidate) => `${draft.slice(0, ask.from)}@${ask.key}/${written(candidate)}${draft.slice(ask.to)}`;

console.log("— the client: a draft, a cursor, the ask, the list, the draft after a pick of the first");
for (const [draft, cursor] of [["look at @buffer/oct please", 14], ["look at @buffer/oct please", 3], ["@mode/che", 9], ["use @primer/voi now", 12], ["@buffer", 7]]) {
  const ask = asked(draft, cursor);
  if (ask === null) { console.log(JSON.stringify(draft), cursor, "→ no list"); continue; }
  const answer = await offered(die, ask.completer, ask.typed);
  console.log(JSON.stringify(draft), cursor, "→", ask.completer, JSON.stringify(ask.typed), "→", JSON.stringify(answer.candidates.map(written)), "→", JSON.stringify(picked(draft, ask, answer.candidates[0])));
}

console.log("— the runtime: a typed sticker, what the effect received");
for (const typed of ["buffer/4", "buffer/0,4", "buffer/0:2", "buffer/-1", "buffer/cuttle,-1", "buffer/oct", "buffer/cuttle", "buffer/99", "mode/daemon/runtime/mode/teacher/chess", "mode/che", "primer/tactics/voice"]) {
  const ctx = { ...die, turn: { buffers: [], modes: [], primers: [] } };
  try {
    await steer.dispatch.invoke(stickers, new Signal(typed), async (carry, effect, steps) =>
      carry({ ...ctx, params: fromm.match(steps).parameters }, steer.strategy.resolve(effect)),
    );
    console.log(`@${typed}`.padEnd(42), JSON.stringify(ctx.turn));
  } catch (fault) {
    console.log(`@${typed}`.padEnd(42), "fault:", fault.message);
  }
}
