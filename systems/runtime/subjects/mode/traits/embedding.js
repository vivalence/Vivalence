import { Vector } from "@vivalence/typology";
import * as gestalten from "../../../gestalten/index.js";

export const EMBEDDING = (mode, modeDie) => {
  mode.embedding = new Vector().graft(gestalten.embedding);
  if (modeDie.domain?.embedding) mode.embedding.graft(modeDie.domain.embedding);
  if (mode.module.embedding) mode.embedding.graft(mode.module.embedding);
};
