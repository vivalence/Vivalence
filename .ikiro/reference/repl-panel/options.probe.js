import * as ghost from "@vivalence/ghost";
import { Vector } from "@vivalence/typology";

const groups = Object.values(ghost.commands).flatMap((group) => Object.values(group));
const all = new Vector().graft(...groups.filter((held) => held instanceof Vector));
const rows = ghost.shard.keymap.catalog(all);
console.log(JSON.stringify({
  rows: rows.length,
  optionedNoArgs: rows.filter((row) => row.options.length > 0 && !row.args).map((row) => row.nature),
  paramed: rows.filter((row) => row.nature.includes("/:") || row.nature.includes("(.*)")).map((row) => row.nature),
}));
