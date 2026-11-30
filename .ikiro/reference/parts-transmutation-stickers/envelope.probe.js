const quoted = (value) => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const BODIES = [
  [(body) => typeof body === "string", (body) => body],
  [() => true, (body) => JSON.stringify(body)],
];

export const enclosed = (tag, identity, body) => {
  const attributes = Object.entries(identity).map(([key, value]) => ` ${key}="${quoted(value)}"`).join("");
  const text = BODIES.find(([holds]) => holds(body))[1](body);
  return { type: "text", text: `<${tag}${attributes}>\n${text}\n</${tag}>` };
};

const stored = JSON.parse(await Deno.readTextFile(Deno.args[0]));
for (const held of stored) {
  const buffer = { ...held, data: JSON.parse(held.data), trait: JSON.parse(held.trait) };
  console.log(
    enclosed(
      "buffer",
      { id: buffer.id, index: buffer.index, name: buffer.trait.LABELED.name, mode: buffer.mode, mime: buffer.mime },
      buffer.data,
    ).text,
    "\n",
  );
}
console.log(enclosed("file", { id: "01a20f45-47a8-77fa-b928-4c60ee5068e6", path: "books/051be418.html", mime: "text/html" }, "<h1>What Cloudflare Doesn't Tell You</h1>").text, "\n");
console.log(enclosed("note", { id: "01a2…", slug: "garden" }, "the octopus hides at noon").text);
