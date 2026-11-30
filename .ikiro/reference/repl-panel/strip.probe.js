import { shape, steer, Vector } from "@vivalence/typology";
import { stickers } from "../../../systems/runtime/gestalten/stickers.js";
console.log(JSON.stringify(JSON.parse(JSON.stringify(shape.strip(stickers))), null, 1).slice(0, 1500));
const built = new Vector().open({ nature: "/tactics/voice", valence: "v" }, () => 1).open({ nature: "/tactics/plan" }, () => 2);
console.log(steer.trie.leaves(built).map((leaf) => leaf.steps.map((s) => s.nature)));
