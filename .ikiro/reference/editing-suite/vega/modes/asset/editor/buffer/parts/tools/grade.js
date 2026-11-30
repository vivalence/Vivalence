import { keyed } from "../../../../../../domain/vega/fold.js";
import { GRADE, parametric } from "../../kit/monitor.svelte.js";
import { generator } from "../../kit/rails.js";

export const of = (session) =>
  generator(session.world[session.selected.ref]) === "op.grade"
    ? session.selected
    : session.clips.find(
      (one) =>
        one.joins !== null &&
        generator(session.world[one.ref]) === "op.grade" &&
        one.joins.includes(session.selected.name),
    ) ?? null;

export const params = (session, graded) => ({
  ...GRADE,
  ...parametric(session, graded.ref).params,
  ...graded.placed.params,
});

export const amount = (session, graded) =>
  keyed(
    graded.placed.keys,
    "params.amount",
    session.playhead - graded.at,
    params(session, graded).amount,
  );
