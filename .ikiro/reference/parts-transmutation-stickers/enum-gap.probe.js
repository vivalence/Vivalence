import { Vector, steer } from "@vivalence/typology";
import * as commands from "../../../systems/ghost/gestalten/commands/index.js";
const vectors = Object.values(commands).flatMap((group) => Object.values(group)).filter((held) => held instanceof Vector);
const enumerated = (property) => Array.isArray(property.anyOf) && property.anyOf.some((member) => Object.hasOwn(member, "const"));
const rows = vectors.flatMap((vector) =>
  steer.trie.leaves(vector)
    .filter(({ steps }) => steps.at(-1).input !== undefined && steps.at(-1).input.properties !== undefined)
    .map(({ steps }) => ["/" + steps.map((step) => step.nature).join("/"), Object.values(steps.at(-1).input.properties).map(enumerated)]),
);
console.log("vectors", vectors.length, "commands with input", rows.length);
console.log("first is enum:", rows.filter(([, held]) => held[0]).length);
console.log("an enum past the first:", JSON.stringify(rows.filter(([, held]) => held.slice(1).some(Boolean)).map(([nature]) => nature)));
