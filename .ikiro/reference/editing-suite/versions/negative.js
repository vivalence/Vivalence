import * as a from "./a-uses.js";
console.log([...a.HALLUCINATED.errors({ faculty: "x", prompt: "y", references: [{ asset: "mara", role: "hero" }], settings: {} })].length);
console.log([...a.PLACED.errors({ layer: "harbour", name: "dawn.0", track: "V1", at: 0, span: { start: 0, duration: 96 } })].length);
