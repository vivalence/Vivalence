import { specimen } from "@vivalence/typology";
import { compile } from "svelte/compiler";
import { emit, scales, THEMES } from "@vivalence/dapper";
import { fromFileUrl, join, relative } from "@std/path";
import { ICONS } from "../buffer/kit/icons.js";
import * as timecode from "../buffer/kit/timecode.js";
import * as layout from "../buffer/kit/layout.js";

const KIT = fromFileUrl(new URL("../buffer/kit/", import.meta.url));
const ROOT = fromFileUrl(new URL("../../../../../../../../", import.meta.url));
const PARTS = Deno.readTextFileSync(join(ROOT, "subsystems/drapes/parts.css"));

function* walk(folder) {
  for (const entry of Deno.readDirSync(folder)) {
    const path = join(folder, entry.name);
    if (entry.isDirectory) yield* walk(path);
    else if (/\.(svelte|js)$/.test(entry.name)) yield path;
  }
}

const FILES = [...walk(KIT)].sort().map((path) => ({ name: relative(KIT, path), text: Deno.readTextFileSync(path) }));

const NAMED = "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(" ");

const styles = (text) =>
  [
    ...[...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(([, body]) => body),
    ...[...text.matchAll(/\sstyle(?::[\w-]+)?="([^"]*)"/g)].map(([, body]) => body),
  ].join("\n");

const values = (style) => [...style.matchAll(/:\s*([^;{}]+)/g)].map(([, value]) => value.replace(/var\([^)]*\)/g, ""));

const declared = (css) => new Set([...css.matchAll(/(?:^|[{;\s"])(--[a-zA-Z0-9-]+)\s*:/g)].map(([, name]) => name));

const reads = (text) => new Set([...text.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)].map(([, name]) => name));

const zones = (name) =>
  [...emit(name, THEMES[name]).matchAll(/^([^\n{}]+) \{\n([^}]*)\}/gm)].map(([, selector, body]) => ({ selector, emitted: declared(body) }));

const SCALED = declared(scales());

const EMITTED = new Set([...SCALED, ...Object.keys(THEMES).flatMap((name) => zones(name).flatMap((block) => [...block.emitted]))]);

const TAKEN = new Set(
  [...PARTS.replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)/g, "").matchAll(/([^{}]+)\{/g)]
    .flatMap(([, selector]) => [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map(([, name]) => name)),
);

const classes = (text) =>
  new Set([
    ...[...text.matchAll(/\sclass="([^"]*)"/g)].flatMap(([, list]) => list.replace(/\{[^}]*\}/g, " ").split(/\s+/)).filter(Boolean),
    ...[...text.matchAll(/\sclass:([\w-]+)/g)].map(([, name]) => name),
    ...[...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap(([, body]) =>
      [...body.replace(/:global\(/g, "(").matchAll(/([^{}]+)\{/g)].flatMap(([, selector]) =>
        [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map(([, name]) => name)
      )
    ),
  ]);

specimen.describe("the kit — every file reads dapper by name and paints nothing of its own", () => {
  specimen.it("the kit holds the files it was built with", () => {
    const names = new Set(FILES.map((file) => file.name));
    const built = ["Theme.svelte", "icons.js", "Icon.svelte", "Key.svelte", "RailKey.svelte", "Rail.svelte", "Dial.svelte", "Sheet.svelte", "Tabs.svelte", "Field.svelte", "Mark.svelte", "Echo.svelte", "timecode.js", "layout.js", "pointer.js"];
    specimen.expect(built.filter((name) => !names.has(name))).toEqual([]);
  });

  for (const file of FILES) {
    specimen.it(`${file.name}: no hex, no rgb( and no named colour in a style`, () => {
      const style = styles(file.text);
      const named = values(style).flatMap((value) => NAMED.filter((colour) => new RegExp(`(?<![\\w-])${colour}(?![\\w-])`, "i").test(value)));
      specimen.expect({ hex: file.text.match(/#[0-9a-fA-F]{3,8}\b/g), rgb: style.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(/g), named }).toEqual({ hex: null, rgb: null, named: [] });
    });

    specimen.it(`${file.name}: every var it reads, dapper emits in every theme and zone`, () => {
      const own = declared(styles(file.text));
      for (const name of Object.keys(THEMES)) {
        for (const block of zones(name)) {
          const unresolved = [...reads(file.text)].filter((variable) => !block.emitted.has(variable) && !SCALED.has(variable) && !own.has(variable));
          specimen.expect({ selector: block.selector, unresolved }).toEqual({ selector: block.selector, unresolved: [] });
        }
      }
    });

    specimen.it(`${file.name}: no local custom property carries a dapper name`, () => {
      specimen.expect([...declared(styles(file.text))].filter((name) => EMITTED.has(name))).toEqual([]);
    });

    specimen.it(`${file.name}: no class name the chrome's parts.css styles`, () => {
      specimen.expect([...classes(file.text)].filter((name) => TAKEN.has(name))).toEqual([]);
    });

    if (file.name.endsWith(".svelte")) {
      specimen.it(`${file.name} compiles as a runes component without warnings`, () => {
        const out = compile(file.text, { generate: "client", runes: true, filename: file.name });
        specimen.expect(out.js.code.length > 0).toBe(true);
        specimen.expect(out.warnings.map((warning) => `${warning.code}: ${warning.message}`)).toEqual([]);
      });
    }
  }

  specimen.it("the pins see what they must: the chrome's names and dapper's", () => {
    specimen.expect(["tabs", "field", "mark", "sign", "scrim", "back", "dot", "head"].filter((name) => !TAKEN.has(name))).toEqual([]);
    specimen.expect(["--plane", "--text-ink", "--signal-primary", "--size-type-xs", "--shape-radius-key", "--font-family-code"].filter((name) => !EMITTED.has(name))).toEqual([]);
    specimen.expect(classes('<b class="tabs {x}" class:mark></b><style>:global(.vega .field) {}</style>')).toEqual(new Set(["tabs", "mark", "vega", "field"]));
    specimen.expect(values(styles('<style>.a { color: red; white-space: nowrap; }</style>'))).toEqual(["red", "nowrap"]);
  });
});

specimen.describe("the kit — icons, timecode and layout", () => {
  specimen.it("the icon table holds the design's 62 paths under 67 names, each a path in a 20 box", () => {
    specimen.expect([Object.keys(ICONS).length, new Set(Object.values(ICONS)).size]).toEqual([67, 62]);
    specimen.expect(Object.entries(ICONS).filter(([, path]) => !/^M[\d\s.,MmLlHhVvCcSsQqAaZz-]+$/.test(path))).toEqual([]);
    specimen.expect([ICONS.edit === ICONS.rename, ICONS.node === ICONS.plus, ICONS.render === ICONS.play, ICONS.replace === ICONS.reroll, ICONS.speak === ICONS.voice]).toEqual([true, true, true, true, true]);
  });

  specimen.it("frames at a rate write as mm:ss:ff and hh:mm:ss:ff", () => {
    specimen.expect([timecode.short(126, 30), timecode.long(110430, 30), timecode.offset(-36, 24), timecode.offset(0, 30), timecode.short(4 * 3600 * 25, 25)]).toEqual([
      "00:04:06",
      "01:01:21:00",
      "-00:01:12",
      "+00:00:00",
      "240:00:00",
    ]);
    specimen.expect(timecode.split(110430, 30)).toEqual({ sign: "+", hours: 1, minutes: 1, seconds: 21, frames: 0 });
  });

  specimen.it("read is write's unfold, at every rate the frame allows", () => {
    for (const rate of [12, 24, 25, 30, 60, 120]) {
      for (const count of [0, 1, rate - 1, rate, 59 * rate + rate - 1, 3600 * rate + 7, -(rate + 3)]) {
        specimen.expect([rate, count, timecode.read(timecode.short(count, rate), rate), timecode.read(timecode.long(count, rate), rate), timecode.read(timecode.offset(count, rate), rate)]).toEqual([rate, count, count, count, count]);
      }
    }
  });

  specimen.it("a timecode outside its rate is loud", () => {
    specimen.expect(() => timecode.read("00:04:30", 30)).toThrow("30 frames at 30");
    specimen.expect(() => timecode.read("00:60:00", 30)).toThrow("60 seconds");
    specimen.expect(() => timecode.read("01:60:00:00", 30)).toThrow("60 minutes");
    specimen.expect(() => timecode.read("4s", 30)).toThrow("not a timecode");
    specimen.expect(() => timecode.short(1.5, 30)).toThrow("whole frames");
    specimen.expect(() => timecode.short(1, 0)).toThrow("whole rate");
  });

  specimen.it("the desk starts at 960 px of the surface's own width", () => {
    specimen.expect([layout.DESK, layout.desk(0), layout.desk(390), layout.desk(959), layout.desk(960), layout.desk(1280)]).toEqual([960, false, false, false, true, true]);
    specimen.expect(() => layout.desk(Number.NaN)).toThrow("a length in px");
  });
});
