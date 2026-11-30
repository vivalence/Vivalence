import { Vector, soma } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";
import { controlled, elapsed } from "../../../systems/anima/src/skins/chrome/panels/sidebar/sections.js";

const belt = ghost.belt;
const SECOND = 1000;

export const WORDS = 6;

export const heard = (dictation) =>
  [belt.dictation.spoken(dictation), belt.dictation.tail(dictation)]
    .filter(Boolean)
    .join(" ")
    .split(/\s+/)
    .slice(-WORDS)
    .join(" ");

const SAID = [
  [(state) => state === "idle", (state) => state],
  [(state, call, now, dictation) => state === "dictate" && heard(dictation) === "", (state) => state],
  [(state) => state === "dictate", (state, call, now, dictation) => heard(dictation)],
  [() => true, (state, call, now) => `${state} · ${elapsed((now - call.since) / SECOND)}`],
];

export const said = (state, call, now, dictation) =>
  SAID.find(([test]) => test(state, call, now, dictation))[1](state, call, now, dictation);

const HEARD = [
  { event: "/turn/open", turn: { role: "user", id: "turn-1" } },
  { event: "/part/open", index: 0, part: { type: "text", text: "" } },
  { event: "/part/delta", index: 0, part: { text: "Vado al mercato a comprare il pane." } },
  { event: "/part/close", index: 0 },
  { event: "/turn/close", turn: { meta: {} } },
  { event: "/turn/open", turn: { role: "user", id: "turn-2" } },
  { event: "/part/open", index: 0, part: { type: "text", text: "" } },
  { event: "/part/delta", index: 0, part: { text: "poi " } },
  { event: "/part/draft", index: 0, part: { text: "torno a" } },
];
const at = (count) => HEARD.slice(0, count).reduce(soma.transcript, { turns: [], open: null });

console.log(JSON.stringify(said("idle", null, 0, null)));
for (const count of [0, 3, 9]) console.log(count, JSON.stringify(said("dictate", null, 0, at(count))));
console.log(JSON.stringify(said("listening", { since: 0 }, 65000, null)));

const eared = new Vector().graft(ghost.commands.content.dictate);
const row = (commands, dictation) => controlled(commands, dictation, null).find(([, key]) => key === "d");
console.log(JSON.stringify({ earless: row(new Vector(), null) ?? "undefined" }));
console.log(JSON.stringify({ idle: row(eared, null).slice(1) }));
console.log(JSON.stringify({ live: row(eared, at(3)).slice(1) }));
