import { PLACED } from "./literal/placed.js";
import { DECIDED } from "./literal/decided.js";
import { SEQUENCED } from "./literal/sequenced.js";
import { SOURCED } from "./literal/sourced.js";
import { HALLUCINATED } from "./literal/hallucinated.js";
import { PARAMETRIC } from "./literal/parametric.js";
import { GRAPHED } from "./literal/graphed.js";
import { FRAMED } from "./literal/framed.js";
import { JOINED } from "./literal/joined.js";
import { ANNOTATED } from "./literal/annotated.js";
import { PORTED } from "./symbol/ported.js";
import { TAKEN } from "./note/taken.js";
import { MARKED } from "./note/marked.js";

export const literal = [PLACED, DECIDED, SEQUENCED, SOURCED, HALLUCINATED, PARAMETRIC, GRAPHED, FRAMED, JOINED, ANNOTATED];
export const symbol = [PORTED];
export const note = [TAKEN, MARKED];
