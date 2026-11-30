import { specimen, Vector, shape } from "@vivalence/typology";

// shape.strip = the contract serializer: a Vector trie → {effect?, branches} JSON,
// the faithful cata of the Vector's own {effect, trajectories}. Load-bearing —
// feeds /metadata aperture+emitter endpoints, the conversation handshake, and
// shape.connection.wire. Each node carries its OWN effect (metadata); a leaf is a
// branch whose node has an effect and no sub-branches.
specimen.describe("shape.strip — the {effect, branches} contract", () => {
  specimen.it("serializes each node's effect (with input/output) + nested branches", () => {
    const vector = new Vector()
      .open({ nature: "ask", input: "IN" }, () => {})
      .open({ nature: "tell", output: "OUT" }, () => {})
      .open("/sub/leaf", () => {});
    specimen.expect(shape.strip(vector)).toEqual({
      branches: {
        ask: { effect: { input: "IN" }, branches: {} },
        tell: { effect: { output: "OUT" }, branches: {} },
        sub: { branches: { leaf: { effect: {}, branches: {} } } },
      },
    });
  });

  specimen.it("root affect() rides the top node's effect", () => {
    const vector = new Vector().affect(() => {}).open("/child", () => {});
    specimen.expect(shape.strip(vector)).toEqual({
      effect: {},
      branches: { child: { effect: {}, branches: {} } },
    });
  });

  specimen.it("empty vector → empty contract", () => {
    specimen.expect(shape.strip(new Vector())).toEqual({ branches: {} });
  });

  specimen.it("deep nesting recurses", () => {
    const vector = new Vector().open("/a/b/c", () => {});
    specimen.expect(shape.strip(vector)).toEqual({
      branches: { a: { branches: { b: { branches: { c: { effect: {}, branches: {} } } } } } },
    });
  });
});

specimen.describe("shape.strip — defaulted input", () => {
  specimen.it("no argument → empty contract (total on undefined)", () => {
    specimen.expect(shape.strip()).toEqual({ branches: {} });
  });
});

specimen.describe("shape.strip — custom pluck (the second optional input)", () => {
  specimen.it("a custom effect-builder reshapes the node's effect metadata", () => {
    const vector = new Vector().open({ nature: "x", input: "IN" }, () => {});
    const tagged = shape.strip(vector, (pattern) => ({ hasInput: pattern?.input !== undefined }));
    specimen.expect(tagged).toEqual({ branches: { x: { effect: { hasInput: true }, branches: {} } } });
  });

  specimen.it("a group edge's pattern metadata rides as meta; a bare segment stays { branches }", () => {
    const vector = new Vector();
    vector.branch({ nature: "leader", valence: "the leader" }).branch({ nature: "d", valence: "display · how do I see it" });
    vector.open({ nature: "leader/d/d", valence: "/dock" }, () => {});
    vector.open("bare/x", () => {});
    const stripped = shape.strip(vector).branches;
    specimen.expect(stripped.leader.meta).toEqual({ valence: "the leader" });
    specimen.expect(stripped.leader.branches.d.meta).toEqual({ valence: "display · how do I see it" });
    specimen.expect(stripped.leader.branches.d.branches.d).toEqual({ effect: { valence: "/dock" }, branches: {} });
    specimen.expect(stripped.bare).toEqual({ branches: { x: { effect: {}, branches: {} } } });
  });
});

specimen.describe("shape.strip — candidates rides the effect", () => {
  const signatures = [
    { nature: "/buffer/:buffer", valence: "a buffer of this thread", candidates: { ":buffer": "buffer" } },
    { nature: "/mode", valence: "move the thread", candidates: { reference: "mode", "--slug": "mode" } },
    { nature: "/quit", valence: "leave" },
  ];
  const stripped = shape.strip(
    signatures.reduce((vector, signature) => vector.open(signature, () => {}), new Vector()),
  ).branches;

  specimen.it("a path step, an input key and a flag survive the strip", () => {
    specimen.expect(stripped.buffer.branches[":buffer"].effect.candidates).toEqual(signatures[0].candidates);
    specimen.expect(stripped.mode.effect.candidates).toEqual(signatures[1].candidates);
  });

  specimen.it("a signature without candidates strips without the key", () => {
    specimen.expect(stripped.quit.effect).toEqual({ valence: signatures[2].valence });
  });

  specimen.it("the stripped contract survives JSON, as it crosses the wire", () => {
    specimen.expect(JSON.parse(JSON.stringify(stripped)).mode.effect.candidates).toEqual(signatures[1].candidates);
  });
});
