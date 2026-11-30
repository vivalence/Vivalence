import { Vector, belt, shape, specimen, v } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";

const NATURES = ["/modes", "/mode", "/mode/close", "/theme", "/frame/mode", "/model", "/dock/more"];
const catalog = NATURES.map((nature) => ({ nature, args: false, options: [] }));
const natures = (draft) => ghost.belt.catalog.completions(catalog, draft).map((completion) => completion.row.nature);

specimen.describe("belt.catalog.completions — a direct hit first, then a prefix, a substring, a scatter; the shorter nature wins a tie", () => {
  specimen.it("a direct hit leads its longer siblings, whatever the catalog's order", () => {
    specimen.expect(natures("/mode")).toEqual(["/mode", "/modes", "/model", "/mode/close", "/frame/mode"]);
    specimen.expect(natures("/MODE")).toEqual(natures("/mode"));
  });

  specimen.it("a prefix leads a substring, a substring leads a scatter, shorter first inside each", () => {
    specimen.expect(natures("/mod")).toEqual(["/mode", "/modes", "/model", "/mode/close", "/frame/mode"]);
    specimen.expect(natures("/me")).toEqual(["/theme", "/frame/mode", "/mode", "/modes", "/model", "/dock/more", "/mode/close"]);
  });

  specimen.it("nothing typed keeps the catalog's order; the catalog is not mutated", () => {
    specimen.expect(natures("/")).toEqual(NATURES);
    natures("/mode");
    specimen.expect(catalog.map((command) => command.nature)).toEqual(NATURES);
  });

  specimen.it("listed fills the draft from the ranked completions", () => {
    specimen.expect(ghost.belt.catalog.listed(catalog, "/mode").at(0)).toBe("/mode");
  });
});

const REFERENCES = [
  "/daemon/education/mode/tactic/harvest/drain",
  "/daemon/education/mode/teacher/francesca/drill",
  "/runtime/runtime/mode/harness/runtime/fs/read",
  "/runtime/runtime/mode/harness/runtime/fs/delete",
];
const LOADING = [{ nature: "/tool/load", args: true, options: [], input: { type: "object", properties: { references: { type: "array" } } } }, ...catalog];

specimen.describe("belt.catalog.segments · pathing — a references command completes one segment, a word filters, a space ticks", () => {
  specimen.it("a path completes its next segment; nothing typed offers the roots", () => {
    specimen.expect(ghost.belt.catalog.segments(REFERENCES, "/daemon/education/mode/ta")).toEqual(["/daemon/education/mode/tactic"]);
    specimen.expect(ghost.belt.catalog.segments(REFERENCES, "/daemon/education/mode/tactic/")).toEqual(["/daemon/education/mode/tactic/harvest"]);
    specimen.expect(ghost.belt.catalog.segments(REFERENCES, "/daemon/education/mode/t")).toEqual(["/daemon/education/mode/tactic", "/daemon/education/mode/teacher"]);
    specimen.expect(ghost.belt.catalog.segments(REFERENCES, "")).toEqual(["/daemon", "/runtime"]);
  });

  specimen.it("a word filters whole references", () => {
    specimen.expect(ghost.belt.catalog.segments(REFERENCES, "fs")).toEqual(REFERENCES.slice(2));
  });

  specimen.it("pathing ticks every earlier word, completes the last; a command without references is not pathed", () => {
    const pathed = ghost.belt.catalog.pathing(LOADING, "/tool/load /runtime/runtime/mode/harness/runtime/fs/read /daemon/education/mode/ta", () => REFERENCES);
    specimen.expect(pathed).toEqual({
      nature: "/tool/load",
      filter: "/daemon/education/mode/ta",
      head: "/tool/load /runtime/runtime/mode/harness/runtime/fs/read",
      ticked: ["/runtime/runtime/mode/harness/runtime/fs/read"],
      options: ["/daemon/education/mode/tactic"],
    });
    specimen.expect(ghost.belt.catalog.pathing(LOADING, "/mode chat", () => REFERENCES)).toBe(null);
  });
});

const SIDES = ["left", "right"];
const VIEWS = ["full", "docked", "closed"];

const COMMANDS = ghost.shard.keymap.catalog(
  new Vector()
    .open({ nature: "/tier", valence: "one finite set", input: v.object({ tier: v.enum(["frugal", "fast"]) }) }, () => {})
    .open(
      {
        nature: "/mode",
        valence: "move the thread",
        input: v.object({ reference: v.string(), slug: v.string().optional() }),
        candidates: { reference: "mode", "--slug": "mode" },
      },
      () => {},
    )
    .open(
      { nature: "/dock", valence: "two finite sets", input: v.object({ side: v.enum(SIDES), view: v.enum(VIEWS) }) },
      () => {},
    )
    .open(
      {
        nature: "/primer/load",
        valence: "many of one set",
        input: v.object({ references: v.array(v.string()) }),
        candidates: { references: "primer" },
      },
      () => {},
    )
    .open({ nature: "/quit", valence: "no input" }, () => {}),
);

const STICKERS = new Vector()
  .open({ nature: "buffer", valence: "current buffer" }, () => {})
  .open({ nature: "buffer/new", valence: "a literal step beside a parameter" }, () => {})
  .open(
    { nature: "buffer/:buffer", valence: "a buffer of this thread", candidates: { ":buffer": "buffer" } },
    () => {},
  )
  .open({ nature: "primer/(.*)", valence: "a primer to load", candidates: { "*": "primer" } }, () => {});

const SIGNED = [
  ...COMMANDS,
  ...ghost.shard.keymap.stickers(JSON.parse(JSON.stringify(shape.strip(STICKERS)))),
];

const completer = (nature, parameter, filter, name, ticked = []) => ({
  nature,
  parameter,
  filter,
  ticked,
  source: "candidates",
  completer: name,
});

const enumerated = (nature, parameter, filter, members) => ({
  nature,
  parameter,
  filter,
  ticked: [],
  source: "input",
  members,
});

const DRAFTS = [
  ["/tier fa", enumerated("/tier", "tier", "fa", ["frugal", "fast"])],
  ["/tier ", enumerated("/tier", "tier", "", ["frugal", "fast"])],
  ["/mode chess", completer("/mode", "reference", "chess", "mode")],
  ["/mode chess teacher", completer("/mode", "reference", "chess teacher", "mode")],
  ["/mode chess --slug=dew", completer("/mode", "--slug", "dew", "mode")],
  ["/mode --slug=dew chess", completer("/mode", "reference", "chess", "mode")],
  ["/dock left ", enumerated("/dock", "view", "", VIEWS)],
  ["/dock left do", enumerated("/dock", "view", "do", VIEWS)],
  ["/dock  left  do", enumerated("/dock", "view", "do", VIEWS)],
  ["/primer/load dewey", completer("/primer/load", "references", "dewey", "primer")],
  ["/primer/load /runtime/fs voi", completer("/primer/load", "references", "voi", "primer", ["/runtime/fs"])],
  ["@buffer/oct", completer("@buffer/:buffer", ":buffer", "oct", "buffer")],
  ["@buffer/", completer("@buffer/:buffer", ":buffer", "", "buffer")],
  ["look at @buffer/0,oct", completer("@buffer/:buffer", ":buffer", "0,oct", "buffer")],
  ["@primer/tactics/voi", completer("@primer/(.*)", "*", "tactics/voi", "primer")],
  ["use @primer/", completer("@primer/(.*)", "*", "", "primer")],
  ["/buffer/oct", null],
  ["look at @buffer/0 ", null],
  ["mail a@buffer/0", null],
  ["@buffer/new", null],
  ["@buffer", null],
  ["/tier", null],
  ["/mode chess --sl", null],
  ["/mode chess --tone=warm", null],
  ["/quit now", null],
  ["/nothing x", null],
];

specimen.describe("belt.catalog.asked — a draft names the parameter under the cursor, its filter and its set", () => {
  for (const [draft, expected] of DRAFTS)
    specimen.it(`"${draft}"`, () => {
      specimen.expect(ghost.belt.catalog.asked(SIGNED, draft)).toEqual(expected);
    });

  specimen.it("the catalog is not mutated", () => {
    const before = JSON.stringify(SIGNED);
    for (const [draft] of DRAFTS) ghost.belt.catalog.asked(SIGNED, draft);
    specimen.expect(JSON.stringify(SIGNED)).toBe(before);
  });
});

const natured = (draft) => ghost.belt.catalog.completions(SIGNED, draft).map((completion) => completion.row.nature);

const OPENS = [
  ["/", true, "/", ""],
  ["look at @", true, "look at @", "look at @"],
  ["look at", false, "/", "look at"],
  ["mail a@", false, "/", "mail a@"],
  ["/mode chess", false, "/mode chess", ""],
];

const WORDS = [
  ["", 0],
  ["/mode chess", 0],
  ["look at @buffer/oct", 8],
  ["@buffer/oct", 0],
  ["look at @buffer/0 ", null],
  ["look at", null],
];

const entity = (id, slug, name) => ({ candidate: "entity", type: "buffer", id, slug, name, matched: [] });

specimen.describe("one catalog for commands and stickers — the word under completion picks its rows by its sigil", () => {
  for (const [draft, opening, opened, closed] of OPENS)
    specimen.it(`${JSON.stringify(draft)} opens ${opening}, opened ${JSON.stringify(opened)}, closed ${JSON.stringify(closed)}`, () => {
      specimen.expect([ghost.belt.catalog.opening(draft), ghost.belt.catalog.opened(draft), ghost.belt.catalog.closed(draft)])
        .toEqual([opening, opened, closed]);
    });

  for (const [draft, worded] of WORDS)
    specimen.it(`${JSON.stringify(draft)} is worded from ${worded}`, () => {
      specimen.expect(ghost.belt.catalog.worded(draft)).toBe(worded);
    });

  specimen.it("the repl holds the word under completion; a rewrite of it keeps the turn before it", () => {
    specimen.expect(
      ["look at @bu", "/qu", "", "look at"].map((draft) => ghost.belt.catalog.word(draft)),
    ).toEqual(["@bu", "/qu", "", ""]);
    specimen.expect([
      ghost.belt.catalog.reword("look at @bu", "@buffer/"),
      ghost.belt.catalog.reword("/qu", "/quit"),
      ghost.belt.catalog.reword("look at @", ""),
    ]).toEqual(["look at @buffer/", "/quit", "look at "]);
  });

  specimen.it("@ lists the stickers, / the commands; a turn lists its last word's stickers, a turn without one nothing", () => {
    specimen.expect(natured("@bu")).toEqual(["@buffer", "@buffer/new", "@buffer/:buffer"]);
    specimen.expect(natured("look at @bu")).toEqual(natured("@bu"));
    specimen.expect(natured("/qu")).toEqual(["/quit"]);
    specimen.expect(natured("look at")).toEqual([]);
    specimen.expect(natured("").length).toBe(SIGNED.length);
  });

  specimen.it("a sticker row fills up to its parameter, a whole sticker with a space; the turn before it stays", () => {
    specimen.expect(ghost.belt.catalog.listed(SIGNED, "look at @bu")).toEqual([
      "look at @buffer ",
      "look at @buffer/new ",
      "look at @buffer/",
    ]);
    specimen.expect(ghost.belt.catalog.listed(SIGNED, "@pri")).toEqual(["@primer/"]);
  });

  specimen.it("an answer lists its candidates; each fills the typed term, the terms before a comma stay", () => {
    const draft = "look at @buffer/0,cutt";
    const found = { count: 2, candidates: [entity("b0", "0", "Octopuses"), entity("b1", "1", "Cuttlefish")] };
    const candidates = ghost.belt.catalog.answered(draft, ghost.belt.catalog.asked(SIGNED, draft), found);
    specimen.expect([candidates.draft, candidates.count, candidates.candidates.map((candidate) => candidate.id)])
      .toEqual([draft, 2, ["b1"]]);
    specimen.expect(ghost.belt.catalog.listed(SIGNED, draft, candidates)).toEqual(["look at @buffer/0,1 "]);
    const voice = { candidate: "signature", type: "primer", reference: "/tactics/voice", valence: "the voice", matched: [] };
    const primed = ghost.belt.catalog.answered("@primer/tactics/voi", ghost.belt.catalog.asked(SIGNED, "@primer/tactics/voi"), { count: 1, candidates: [voice] });
    specimen.expect(ghost.belt.catalog.listed(SIGNED, "@primer/tactics/voi", primed)).toEqual(["@primer/tactics/voice "]);
  });

  specimen.it("written: a member its value, then reference, slug, id; said: name, then valence", () => {
    specimen.expect(ghost.belt.catalog.written({ candidate: "member", value: 3 })).toBe("3");
    specimen.expect(ghost.belt.catalog.written(entity("b1", "1", "Cuttlefish"))).toBe("1");
    specimen.expect(ghost.belt.catalog.written({ candidate: "entity", id: "x" })).toBe("x");
    specimen.expect(ghost.belt.catalog.said(entity("b1", "1", "Cuttlefish"))).toBe("Cuttlefish");
    specimen.expect(ghost.belt.catalog.said({ candidate: "signature", valence: "the voice" })).toBe("the voice");
  });

  specimen.it("unstuck drops a sticker and the space after it; the draft is not mutated", () => {
    const draft = "look at @buffer/0 please";
    const [sticker] = belt.sticker.stuck(draft);
    specimen.expect(ghost.belt.catalog.unstuck(draft, sticker)).toBe("look at please");
    specimen.expect(draft).toBe("look at @buffer/0 please");
  });
});
