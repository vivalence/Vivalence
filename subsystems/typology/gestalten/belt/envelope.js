const quoted = (value) => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const BODIES = [
  [(body) => typeof body === "string", (body) => body],
  [() => true, (body) => JSON.stringify(body)],
];

export const enclosed = (tag, identity, body) => {
  const attributes = Object.entries(identity)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => ` ${key}="${quoted(value)}"`)
    .join("");
  return `<${tag}${attributes}>\n${BODIES.find(([holds]) => holds(body))[1](body)}\n</${tag}>`;
};
