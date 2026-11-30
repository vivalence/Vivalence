import { Decoration, WidgetType } from "@codemirror/view";

class Removed extends WidgetType {
  constructor(text) {
    super();
    this.text = text;
  }
  eq(other) {
    return other.text === this.text;
  }
  toDOM() {
    const node = document.createElement("div");
    node.className = "cm-removed";
    node.textContent = this.text;
    return node;
  }
}

const inserted = (doc, from, to) => (from >= to ? [] : [doc.lineAt(from), ...inserted(doc, doc.lineAt(from).to + 1, to)]);

const removed = (doc, hunk) =>
  hunk.removed === ""
    ? []
    : [Decoration.widget({ widget: new Removed(hunk.removed), block: true, side: -1 }).range(doc.lineAt(hunk.fromB).from)];

const marked = (hunk) => Decoration.line({ class: "cm-inserted", attributes: { "data-hunk": hunk.id } });

export const paint = (doc, hunks) =>
  Decoration.set(
    hunks.flatMap((hunk) => [
      ...removed(doc, hunk),
      ...inserted(doc, hunk.fromB, hunk.toB).map((line) => marked(hunk).range(line.from)),
    ]),
    true,
  );
