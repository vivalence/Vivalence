import * as envelope from "./envelope.js";

export const worded = (turn) =>
  turn.parts.some((part) => part.type === "text" && part.text.trim() !== "");

export const words = (turn) =>
  turn.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text.trim())
    .join(" ");

export const SPOKEN = ["user", "assistant"];

export const spoken = (turn) => SPOKEN.includes(turn.role) && worded(turn);

export const ACTING = {
  system: (held, turn) => ({ ...held, pending: [...held.pending, turn] }),
  user: (held, turn) => ({
    pending: [],
    turns: [
      ...held.turns,
      {
        role: "user",
        parts: [
          ...held.pending.map((direction) => ({
            type: "text",
            text: envelope.enclosed("direction", {}, words(direction)),
          })),
          { type: "text", text: words(turn) },
        ],
      },
    ],
  }),
  assistant: (held, turn) => ({
    ...held,
    turns: [...held.turns, { role: "assistant", parts: [{ type: "text", text: words(turn) }] }],
  }),
};

export const acting = (turns) =>
  turns
    .filter(worded)
    .reduce((held, turn) => ACTING[turn.role](held, turn), { turns: [], pending: [] }).turns;

const TOLD = /<said [^>]*turn="([^"]+)"/g;

export const told = (directed) =>
  directed
    .filter((round) => round.role === "user")
    .flatMap((round) => round.parts)
    .filter((part) => part.type === "text")
    .flatMap((part) => [...part.text.matchAll(TOLD)].map((match) => match[1]));

export const telling = (said, directed) =>
  said
    .filter(spoken)
    .filter((turn) => !told(directed).includes(turn.id))
    .map((turn) => ({
      type: "text",
      text: envelope.enclosed("said", { role: turn.role, turn: turn.id }, words(turn)),
    }));

const earlier = (left, right) =>
  (left.createdAt > right.createdAt) - (left.createdAt < right.createdAt);

export const conversed = (turns, calls) =>
  [...turns, ...calls.flatMap((call) => call.filter(spoken))].toSorted(earlier);
