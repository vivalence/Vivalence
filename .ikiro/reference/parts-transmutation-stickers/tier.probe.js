import { v } from "@vivalence/typology";
import { catalog } from "../../../systems/ghost/gestalten/shard/keymap.js";
import { choosing } from "../../../systems/ghost/gestalten/belt/catalog.js";
import { harness } from "../../../systems/ghost/gestalten/commands/content/harness.js";
const rows = catalog(harness);
console.log(JSON.stringify(rows.find((row) => row.nature === "/tier").options));
console.log(JSON.stringify(choosing(rows, "/tier fa")));
