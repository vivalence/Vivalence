import { v } from "@vivalence/typology";
import { translateTurns } from "../../../../commons/hallucinators/anthropic/provider/translate.js";

const text = (role, words, extra = {}) => ({ role, parts: [{ type: "text", text: words }], ...extra });
const use = (id, key, words) => ({
  role: "assistant",
  parts: [{ type: "tool_use", id, name: `actor_${key}`, input: { text: words } }],
  meta: { state: "tools" },
});
const result = (id) => ({ role: "user", parts: [{ type: "tool_result", id, product: {} }] });

const TAGS = {
  role: { stamp: (turn) => ({ ...turn, role: "actor" }), spoken: (turn) => turn.role === "actor" },
  meta: {
    stamp: (turn) => ({ ...turn, meta: { ...turn.meta, spoken: true } }),
    spoken: (turn) => turn.meta?.spoken === true,
  },
};

const timeline = (stamp) => [
  [0, "learner", text("user", "uno")],
  [1, "actor", stamp(text("assistant", "re: uno", { meta: { state: "complete" } }))],
  [2, "director", use("g1", "goal", "card 2")],
  [4, "learner", text("user", "dos")],
  [5, "actor", stamp(text("assistant", "re: dos", { meta: { state: "complete" } }))],
  [7, "learner", text("user", "tres")],
  [8, "actor", stamp(text("assistant", "re: tres", { meta: { state: "complete" } }))],
  [9, "director", result("g1")],
  [10, "director", text("assistant", "directed")],
  [11, "director", use("g2", "goal", "card 4")],
  [12, "director", result("g2")],
  [13, "director", text("assistant", "directed again")],
];

const carrier = (turn) => turn.parts.every((part) => part.type === "tool_result");
const worded = (turn) => turn.parts.some((part) => part.type === "text" && part.text.trim() !== "");

const lenses = (spoken) => {
  const said = (turn) => spoken(turn) || (turn.role === "user" && !carrier(turn));
  const voiced = (turn) => (spoken(turn) ? { role: "assistant", parts: turn.parts } : turn);
  const composed = (turns) =>
    Object.fromEntries(
      turns
        .filter((turn) => !said(turn))
        .flatMap((turn) => turn.parts)
        .filter((part) => part.type === "tool_use" && part.name.startsWith("actor_"))
        .map((part) => [part.name.slice("actor_".length), part.input.text]),
    );
  return {
    acting: (primer, turns, window) => ({
      system: { ...primer, ...composed(turns) },
      turns: turns.filter(said).filter(worded).map(voiced).slice(-window),
      settings: { effort: "none" },
    }),
    directing: (turns) => {
      const folded = turns.reduce(
        (state, turn) => {
          const asked = turn.parts.filter((part) => part.type === "tool_use").map((part) => part.id);
          const answered = turn.parts.filter((part) => part.type === "tool_result").map((part) => part.id);
          const open = [...state.open, ...asked].filter((id) => !answered.includes(id));
          if (said(turn) && state.open.length) return { ...state, held: [...state.held, voiced(turn)] };
          const out = [...state.out, voiced(turn)];
          return open.length ? { ...state, out, open } : { out: [...out, ...state.held], held: [], open };
        },
        { out: [], held: [], open: [] },
      );
      return [...folded.out, ...folded.held];
    },
    shown: (turns) =>
      turns.reduce((rows, turn) => {
        if (said(turn)) return [...rows, { turn, steered: [] }];
        if (!rows.length) return [{ turn: null, steered: [turn] }];
        return [...rows.slice(0, -1), { ...rows.at(-1), steered: [...rows.at(-1).steered, turn] }];
      }, []),
  };
};

const valid = (turns) => {
  const { messages } = translateTurns(turns);
  return messages.every((message, index) => {
    const asked = message.content.filter((block) => block.type === "tool_use").map((block) => block.id);
    if (!asked.length) return true;
    const next = messages[index + 1];
    const answered = (next?.content ?? []).filter((block) => block.type === "tool_result").map((block) => block.tool_use_id);
    return next?.role === "user" && asked.every((id) => answered.includes(id));
  });
};

const brief = (turn) => `${turn.role}:${turn.parts.map((part) => part.text ?? part.id).join("+")}`;

for (const [name, tag] of Object.entries(TAGS)) {
  const events = timeline(tag.stamp);
  const lens = lenses(tag.spoken);
  const byTime = events.map(([, , turn]) => turn);
  const rounds = [
    { wakes: 0, turns: events.filter(([at, who]) => who === "director" && at <= 10).map(([, , turn]) => turn), ends: 10 },
    { wakes: 10, turns: events.filter(([at, who]) => who === "director" && at > 10).map(([, , turn]) => turn), ends: 13 },
  ];
  const told = (until) => events.filter(([at, who]) => who !== "director" && at <= until).map(([, , turn]) => turn);
  const stored = (crash) => {
    let carried = 0;
    const record = [];
    for (const round of rounds.filter((round) => round.wakes <= crash)) {
      const turns = told(round.wakes);
      const learner = turns.findLastIndex((turn) => turn.role === "user");
      record.push(...turns.slice(carried, learner), turns[learner]);
      carried = learner + 1;
      record.push(...events.filter(([at, who]) => who === "director" && at <= crash).map(([, , turn]) => turn).filter((turn) => round.turns.includes(turn)));
    }
    if (crash === Infinity) record.push(...told(Infinity).slice(carried));
    return record;
  };
  const byRound = stored(Infinity);

  console.log(`\n=== tag: ${name}`);
  console.log("turn schematic faults on a spoken turn:", JSON.stringify(v.primitives.hallucination.Turn.faults(tag.stamp(text("assistant", "x"))).map((fault) => `${fault.at} ${fault.reason}`)));
  console.log("\nA stored by time, a lens at the read");
  console.log("  record      ", byTime.map(brief).join(" | "));
  console.log("  raw valid   ", valid(byTime.map((turn) => (tag.spoken(turn) ? { ...turn, role: "assistant" } : turn))));
  console.log("  directing   ", lens.directing(byTime).map(brief).join(" | "));
  console.log("  lens valid  ", valid(lens.directing(byTime)));
  console.log("\nB stored round by round, no lens for the director");
  console.log("  record      ", byRound.map(brief).join(" | "));
  console.log("  raw valid   ", valid(byRound.map((turn) => (tag.spoken(turn) ? { ...turn, role: "assistant" } : turn))));
  for (const crash of [8, 10.5]) {
    const saidBy = told(crash).length;
    const held = stored(crash).filter((turn) => told(Infinity).includes(turn)).length;
    console.log(`  a crash at ${crash}: said ${saidBy} · A holds ${saidBy} · B holds ${held}`);
  }
  console.log("\nthe actor, same on both");
  console.log("  ", JSON.stringify(lens.acting({ identity: "Francesca" }, byTime, 3)));
  console.log("  no leak of the director's word:", !lens.acting({}, byTime, 99).turns.some((turn) => turn.parts[0].text.startsWith("directed")));
  console.log("\nthe dock");
  for (const row of lens.shown(byTime)) console.log("  ", brief(row.turn), row.steered.length ? `  ⤷ ${row.steered.map(brief).join(" , ")}` : "");
}
