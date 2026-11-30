import { Chunk } from "npm:@codemirror/merge@6.13.0";
import { Text } from "npm:@codemirror/state@6.7.6";

const text = (string) => Text.of(string.split("\n"));
const hunks = (base, disk) => Chunk.build(text(base), text(disk));
const splice = (string, from, to, insert) => string.slice(0, from) + insert + string.slice(to);

const take = (base, disk, chunk) => splice(base, chunk.fromA, Math.min(chunk.toA, base.length), disk.slice(chunk.fromB, Math.min(chunk.toB, disk.length)));
const drop = (base, disk, chunk) => splice(disk, chunk.fromB, Math.min(chunk.toB, disk.length), base.slice(chunk.fromA, Math.min(chunk.toA, base.length)));

const base = "import a\n\nexport const f = () => 1;\nexport const g = () => 2;\n";
const disk = "import a\nimport b\n\nexport const f = () => b(1);\nexport const g = () => 2;\nexport const h = 3;\n";

const found = hunks(base, disk);
console.log("hunks", found.length, found.map((chunk) => [chunk.fromA, chunk.toA, chunk.fromB, chunk.toB]));

const taken = take(base, disk, found[0]);
console.log("take 0 → hunks left", hunks(taken, disk).length);
const dropped = drop(base, disk, found.at(-1));
console.log("drop last → hunks left", hunks(base, dropped).length, JSON.stringify(dropped.slice(-30)));

let all = base;
for (const chunk of hunks(base, disk).reverse()) all = take(all, disk, chunk);
console.log("take all → base equals disk", all === disk);
let none = disk;
for (const chunk of hunks(base, disk).reverse()) none = drop(base, none, chunk);
console.log("drop all → disk equals base", none === base);
