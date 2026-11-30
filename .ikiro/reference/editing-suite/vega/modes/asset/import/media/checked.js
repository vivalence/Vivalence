export function checked(ctx, schematic, payload, what) {
  const errors = [...schematic.errors(payload)];
  if (errors.length) {
    throw new ctx.domain.Refusal(`[vega] ${what}: ${errors.map((error) => `${error.instancePath} ${error.message}`).join("; ")}`);
  }
  return payload;
}
