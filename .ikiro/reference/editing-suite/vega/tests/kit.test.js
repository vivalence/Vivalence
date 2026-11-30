import { specimen } from "@vivalence/typology";
import { compile } from "svelte/compiler";
import { emit, scales, THEMES } from "@vivalence/dapper";
import { fromFileUrl, join, relative } from "@std/path";
import { assertEquals } from "@std/assert";
import { encodeBase64 } from "@std/encoding/base64";
import { look, stage } from "./stage/serve.js";

const PACKAGE = fromFileUrl(new URL("../", import.meta.url));
const ROOT = fromFileUrl(new URL("../../../../../", import.meta.url));
const ORIGINAL = join(PACKAGE, "modes/asset/editor/buffer/kit");
const MODES = ["asset/import", "cut/editor", "cut/player"];
const FREIGHT = join(PACKAGE, "tests/topographies/harbour/freight");
const PARTS = Deno.readTextFileSync(join(ROOT, "subsystems/drapes/parts.css"));

function* walk(folder) {
  for (const entry of Deno.readDirSync(folder)) {
    const path = join(folder, entry.name);
    if (entry.isDirectory) yield* walk(path);
    else if (/\.(svelte|js)$/.test(entry.name)) yield path;
  }
}

const SURFACES = MODES.flatMap((mode) => {
  const buffer = join(PACKAGE, "modes", mode, "buffer");
  return [...walk(buffer)]
    .filter((path) => !path.startsWith(join(buffer, "kit")))
    .map((path) => ({
      name: `${mode}/${relative(buffer, path)}`,
      text: Deno.readTextFileSync(path),
    }));
});

const NAMED = [
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond",
  "blue blueviolet brown burlywood cadetblue chartreuse chocolate coral",
  "cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray",
  "darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid",
  "darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey",
  "darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue",
  "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod",
  "gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki",
  "lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan",
  "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon",
  "lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue",
  "lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue",
  "mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen",
  "mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin",
  "navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod",
  "palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum",
  "powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon",
  "sandybrown seagreen seashell sienna silver skyblue slateblue slategray",
  "slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet",
  "wheat white whitesmoke yellow yellowgreen",
].flatMap((words) => words.split(" "));

const styles = (text) =>
  [
    ...[...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(([, body]) => body),
    ...[...text.matchAll(/\sstyle(?::[\w-]+)?="([^"]*)"/g)].map(([, body]) => body),
  ].join("\n");

const values = (style) =>
  [...style.matchAll(/:\s*([^;{}]+)/g)].map(([, value]) => value.replace(/var\([^)]*\)/g, ""));

const declared = (css) =>
  new Set([...css.matchAll(/(?:^|[{;\s"])(--[a-zA-Z0-9-]+)\s*:/g)].map(([, name]) => name));

const reads = (text) =>
  new Set([...text.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)].map(([, name]) => name));

const zones = (name) =>
  [...emit(name, THEMES[name]).matchAll(/^([^\n{}]+) \{\n([^}]*)\}/gm)].map(
    ([, selector, body]) => ({ selector, emitted: declared(body) }),
  );

const SCALED = declared(scales());

const TAKEN = new Set(
  [
    ...PARTS.replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/url\([^)]*\)/g, "")
      .matchAll(/([^{}]+)\{/g),
  ].flatMap(([, selector]) =>
    [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map(([, name]) => name),
  ),
);

const classes = (text) =>
  new Set([
    ...[...text.matchAll(/\sclass="([^"]*)"/g)]
      .flatMap(([, list]) => list.replace(/\{[^}]*\}/g, " ").split(/\s+/))
      .filter(Boolean),
    ...[...text.matchAll(/\sclass:([\w-]+)/g)].map(([, name]) => name),
    ...[...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap(([, body]) =>
      [...body.replace(/:global\(/g, "(").matchAll(/([^{}]+)\{/g)].flatMap(([, selector]) =>
        [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map(([, name]) => name)
      )
    ),
  ]);

specimen.describe("the kit copies — each mode holds what it uses, byte for byte", () => {
  for (const mode of MODES) {
    const held = [...walk(join(PACKAGE, "modes", mode, "buffer/kit"))].sort();

    specimen.it(`${mode}: buffer/kit holds a part of the asset editor's kit, byte-equal`, () => {
      specimen.expect(held.length > 5).toBe(true);
      for (const path of held) {
        const twin = join(ORIGINAL, relative(join(PACKAGE, "modes", mode, "buffer/kit"), path));
        specimen.expect(Deno.readTextFileSync(path), path).toBe(Deno.readTextFileSync(twin));
      }
    });

    specimen.it(`${mode}: every kit file imports a sibling the mode holds`, () => {
      const names = new Set(
        held.map((path) => relative(join(PACKAGE, "modes", mode, "buffer/kit"), path)),
      );
      for (const path of held) {
        const missing = [...Deno.readTextFileSync(path).matchAll(/from\s+"\.\/([^"]+)"/g)]
          .map(([, name]) => name)
          .filter((name) => !names.has(name));
        specimen.expect({ path, missing }).toEqual({ path, missing: [] });
      }
    });
  }

  specimen.it("each mode's surface imports only kit files it holds", () => {
    for (const surface of SURFACES) {
      const mode = surface.name.split("/").slice(0, 2).join("/");
      const missing = [...surface.text.matchAll(/from\s+"\.\/kit\/([^"]+)"/g)]
        .map(([, name]) => name)
        .filter(
          (name) =>
            !Deno.statSync(join(PACKAGE, "modes", mode, "buffer/kit", name), {
              throwIfNoEntry: false,
            }),
        );
      specimen
        .expect({ surface: surface.name, missing })
        .toEqual({ surface: surface.name, missing: [] });
    }
  });
});

specimen.describe("the three surfaces — dapper by name, no colour of their own, one root", () => {
  specimen.it("each mode declares its mount and the mount stands", () => {
    const mounts = [
      "asset/import/buffer/Import.svelte",
      "cut/editor/buffer/Cut.svelte",
      "cut/player/buffer/Player.svelte",
    ];
    const missing = mounts.filter(
      (path) => !Deno.statSync(join(PACKAGE, "modes", path), { throwIfNoEntry: false }),
    );
    specimen.expect(missing).toEqual([]);
  });

  for (const file of SURFACES) {
    specimen.it(`${file.name}: no hex, no rgb( and no named colour in a style`, () => {
      const style = styles(file.text);
      const named = values(style).flatMap((value) =>
        NAMED.filter((colour) => new RegExp(`(?<![\\w-])${colour}(?![\\w-])`, "i").test(value)),
      );
      specimen
        .expect({
          hex: file.text.match(/#[0-9a-fA-F]{3,8}\b/g),
          rgb: style.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(/g),
          named,
        })
        .toEqual({ hex: null, rgb: null, named: [] });
    });

    specimen.it(`${file.name}: every var it reads, dapper emits in every theme and zone`, () => {
      const own = declared(styles(file.text));
      for (const name of Object.keys(THEMES)) {
        for (const block of zones(name)) {
          const unresolved = [...reads(file.text)].filter(
            (variable) =>
              !block.emitted.has(variable) && !SCALED.has(variable) && !own.has(variable),
          );
          specimen
            .expect({ selector: block.selector, unresolved })
            .toEqual({ selector: block.selector, unresolved: [] });
        }
      }
    });

    specimen.it(`${file.name}: no class name the chrome's parts.css styles`, () => {
      specimen.expect([...classes(file.text)].filter((name) => TAKEN.has(name))).toEqual([]);
    });

    specimen.it(`${file.name}: no line past 100 characters`, () => {
      const wide = file.text.split("\n").filter((text) => text.length > 100);
      specimen.expect(wide).toEqual([]);
    });

    specimen.it(`${file.name}: no window listener, no comment, no width media query`, () => {
      specimen.expect({
        window: file.text.match(/\bwindow\.|addEventListener|<svelte:window/g),
        comment: file.text.match(/<!--|^\s*\/\/|(?<![\w"])\/\*/gm),
        media: styles(file.text).match(/@media\s*\([^)]*width/g),
      }).toEqual({ window: null, comment: null, media: null });
    });

    specimen.it(`${file.name}: reads buffer.data whole, never as absent`, () => {
      specimen
        .expect(file.text.match(/buffer\.data\?\.|buffer\.data \?\?|\(next \?\? \{\}\)/g))
        .toBe(null);
    });

    specimen.it(`${file.name}: no length in px but a hairline of one or two`, () => {
      const lengths = [...file.text.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px\b/g)]
        .map(([, count]) => Number(count))
        .filter((count) => count > 2);
      specimen.expect({ lengths, templated: file.text.match(/\}px\b/g) }).toEqual({
        lengths: [],
        templated: null,
      });
    });

    if (file.name.endsWith(".svelte")) {
      specimen.it(`${file.name} compiles as a runes component without warnings`, () => {
        const out = compile(file.text, { generate: "client", runes: true, filename: file.name });
        specimen.expect(out.js.code.length > 0).toBe(true);
        specimen
          .expect(out.warnings.map((warning) => `${warning.code}: ${warning.message}`))
          .toEqual([]);
      });
    }
  }
});

specimen.describe("the import surface offers the kinds its intake probed", () => {
  const surface = SURFACES.find((one) => one.name === "asset/import/Import.svelte");

  specimen.it("holds no table of kinds of its own, and reads the probed event's", () => {
    specimen.expect(surface.text.match(/\bKINDS\b|\ballowed\b/g)).toBe(null);
    specimen.expect(/job\.kinds/.test(surface.text)).toBe(true);
  });
});

const sized = async (selector, view) =>
  JSON.parse(await view.evaluate(`JSON.stringify(document.querySelector("${selector}").getBoundingClientRect())`));

Deno.test({ name: "the three surfaces on the reel", sanitizeResources: false, sanitizeOps: false }, async (t) => {
  await t.step("the player under short ends at 17 s, the base at 26 s", async () => {
    const staged = await stage({ mode: "cut/player", data: { cut: "short" }, seed: ["reel", "reel@short"] });
    try {
      const seen = await look(staged, {
        script: async (view) => {
          const ready = `document.querySelector("video") && document.querySelector("video").readyState >= 1`;
          const clock = `document.querySelector(".ply-clock").textContent.replace(/\\s+/g, " ").trim()`;
          await view.until(ready, 15000);
          const short = await view.evaluate(clock);
          await view.evaluate(`(() => { const video = document.querySelector("video"); video.muted = true; video.currentTime = 16.2; })()`);
          await view.evaluate(`document.querySelector("video").play()`);
          const ended = await view.evaluate(
            `new Promise((resolve) => { const read = () => { const video = document.querySelector("video"); if (video && video.paused) resolve(video.currentTime); else setTimeout(read, 50); }; read(); })`,
          );
          await view.click(".ply-chapter:nth-child(1) .ply-chapter-main");
          await view.until(`${ready} && /upto 0/.test(document.querySelector(".ply-upto").textContent)`, 15000);
          await view.until(`/26:00$/.test(${clock})`, 15000);
          return { short, ended, base: await view.evaluate(clock) };
        },
      });
      assertEquals(seen.faults, []);
      assertEquals(seen.result, { short: "00:00:00 / 00:17:00", ended: 17, base: "00:00:00 / 00:26:00" });
    } finally {
      await staged.close();
    }
  });

  await t.step("the cut editor at 390: the viewer holds its frame and the card lies below it", async () => {
    const staged = await stage({ mode: "cut/editor", data: { cut: "short" }, seed: ["reel", "reel@short"] });
    try {
      const seen = await look(staged, {
        width: 390,
        height: 844,
        script: async (view) => {
          await view.until(`document.querySelector(".cut-frame video, .cut-frame .cut-missing")`, 15000);
          await view.until(`document.querySelector(".cut-decision.current .cut-detail")`, 15000);
          const frame = await sized(".cut-frame", view);
          const taken = await sized(".cut-frame video", view);
          const card = await sized(".cut-decision.current", view);
          return { frame: frame.bottom, taken: taken.bottom, card: card.top };
        },
      });
      assertEquals(seen.faults, []);
      assertEquals(seen.result.taken <= seen.result.frame, true, JSON.stringify(seen.result));
      assertEquals(seen.result.frame <= seen.result.card, true, JSON.stringify(seen.result));
    } finally {
      await staged.close();
    }
  });

  await t.step("the import commits as the kinds its intake probed, picture and sound", async () => {
    const staged = await stage({ mode: "asset/import", data: {}, seed: [] });
    try {
      const files = ["gull.png", "mara.png", "pier.mp4", "voice.m4a"].map((name) => [
        name,
        { png: "image/png", mp4: "video/mp4", m4a: "audio/mp4" }[name.split(".")[1]],
        encodeBase64(Deno.readFileSync(join(FREIGHT, name))),
      ]);
      const seen = await look(staged, {
        script: async (view) => {
          await view.evaluate(`(() => {
            const transfer = new DataTransfer();
            for (const [name, type, base64] of ${JSON.stringify(files)}) {
              const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
              transfer.items.add(new File([bytes], name, { type }));
            }
            const picker = document.querySelector(".imp-picker");
            picker.files = transfer.files;
            picker.dispatchEvent(new Event("change", { bubbles: true }));
          })()`);
          await view.until(
            `document.querySelectorAll(".imp-job").length === 4 && [...document.querySelectorAll(".imp-job")].every((job) => /probed|refused/i.test(job.textContent))`,
            30000,
          );
          const offered = [];
          for (const position of [1, 2, 3, 4]) {
            await view.click(`.imp-job:nth-child(${position}) .imp-job-main`);
            await view.until(`document.querySelector(".imp-commit")`, 5000);
            offered.push(await view.evaluate(
              `[...document.querySelectorAll(".imp-commit button")].map((key) => key.getAttribute("aria-label"))`,
            ));
          }
          return offered;
        },
      });
      assertEquals(seen.faults, []);
      assertEquals(seen.result, [
        ["commit as sticker", "commit as still", "commit"],
        ["commit as still", "commit as sticker", "commit"],
        ["commit"],
        ["commit as music", "commit as voice", "commit"],
      ]);
    } finally {
      await staged.close();
    }
  });
});
