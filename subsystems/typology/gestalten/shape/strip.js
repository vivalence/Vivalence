import * as steer from "../steer/index.js";
import { Vector } from "../../prototypes/vector.js";

const edgeMeta = (pattern, effect) => {
  const meta = {};
  if (pattern?.input !== undefined) meta.input = pattern.input;
  if (pattern?.output !== undefined) meta.output = pattern.output;
  if (pattern?.yields !== undefined) meta.yields = pattern.yields;
  if (pattern?.feeds !== undefined) meta.feeds = pattern.feeds;
  if (pattern?.valence !== undefined) meta.valence = pattern.valence;
  if (pattern?.rank !== undefined) meta.rank = pattern.rank;
  if (pattern?.load !== undefined) meta.load = pattern.load;
  if (pattern?.candidates !== undefined) meta.candidates = pattern.candidates;
  if (effect?.methods) meta.methods = Object.keys(effect.methods);
  return meta;
};

export const strip = (vector = new Vector(), pluck = edgeMeta) =>
  steer.trie.fold(vector, {
    node: (f) => {
      const nested = f.effect instanceof Vector ? strip(f.effect, pluck).branches : {};
      const node = { branches: { ...Object.fromEntries(f.trajectories.map((c) => [c.key, c.node])), ...nested } };
      if (f.signature && f.effect === undefined && Object.keys(pluck(f.signature)).length > 0) node.meta = pluck(f.signature);
      if (f.effect !== undefined) node.effect = pluck(f.signature, f.effect);
      return f.signature ? { key: f.signature.nature, node } : node;
    },
  });
