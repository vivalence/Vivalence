import { Refusal } from "../../refusal.js";

export const checked = (schematic, payload, what) => {
  const errors = [...schematic.errors(payload)];
  if (errors.length) throw new Refusal(`[vega] ${what}: ${errors.map((error) => `${error.instancePath} ${error.message}`).join("; ")}`);
  return payload;
};
