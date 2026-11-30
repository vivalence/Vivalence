import { assert, assertEquals, assertNotEquals, assertStringIncludes } from "@std/assert";
import { fromFileUrl, join } from "@std/path";
import { Connection, shape } from "@vivalence/typology";
import { mount } from "../../../../tests/rig.js";
import { provider } from "../../../../services/ffmpeg/provider/index.js";

const FREIGHT = fromFileUrl(new URL("../../../../tests/topographies/harbour/freight/", import.meta.url));
const FONTS = fromFileUrl(new URL("../../../../domain/vega/fonts/", import.meta.url));
const BASE = "http://vega.test/daemon/vega/mode/asset/import";

const events = async (response) =>
  (await response.text())
    .split("\n\n")
    .filter((frame) => frame.startsWith("data:"))
    .map((frame) => JSON.parse(frame.slice(5)));

const dimensions = (bytes) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  return { width: view.getUint32(16), height: view.getUint32(20), type: bytes[25] };
};

Deno.test({ name: "media", sanitizeResources: false, sanitizeOps: false }, async (t) => {
  const world = await mount();
  const engine = provider({ manifest: { slug: "ffmpeg" }, statics: {} });
  const called = { strip: 0, peaks: 0 };
  world.daemon.providers.ffmpeg = {
    ...engine,
    strip: (...given) => (called.strip++, engine.strip(...given)),
    peaks: (...given) => (called.peaks++, engine.peaks(...given)),
  };
  const wire = shape.http(world.aperture);
  const send = (route, init = {}) => wire(new Request(`${BASE}${route}`, init));
  const drop = (route, name, bytes, headers = {}) =>
    send(route, { method: "POST", headers: { "x-viva-name": encodeURIComponent(name), ...headers }, body: bytes });
  const call = async (route, input) =>
    (await send(route, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) })).json();
  const freight = (name) => Deno.readFile(join(FREIGHT, name));
  const mode = world.modes["asset/import"];

  try {
    const received = {};

    await t.step("a dropped movie lands, is recorded and probed, each stage an event", async () => {
      const pier = await freight("pier.mp4");
      const response = await drop("/receive", "pier.mp4", pier);
      assertEquals(response.headers.get("content-type"), "text/event-stream");
      const [landed, probed] = await events(response);
      assertEquals(landed.stage, "received");
      assertEquals(landed.mime, "video/mp4");
      assertEquals(landed.bytes, pier.length);
      assertEquals(probed.stage, "probed");
      assertEquals({ kind: probed.kind, seconds: probed.seconds, rate: probed.rate, width: probed.width, height: probed.height, pictures: probed.pictures, sounds: probed.sounds }, {
        kind: "shot",
        seconds: 4,
        rate: 24,
        width: 640,
        height: 360,
        pictures: true,
        sounds: false,
      });
      assertEquals(probed.kinds, ["shot"]);
      assert(probed.path.startsWith("intake/pier."));
      assert(probed.path.endsWith(".mp4"));
      received.pier = probed;
      const file = await world.entities.file.findOneOrFail({ id: probed.id });
      assertEquals(file.mode.id, mode.entity.id);
      assertEquals(file.mime, "video/mp4");
      assertEquals(file.path, probed.path);
      assertEquals((await Deno.readFile(file.mount)).length, pier.length);
      assertStringIncludes(file.mount, mode.mountpoint.absolute);
    });

    await t.step("a commit mints the SOURCED asset with its kind and keeps its take at once", async () => {
      const reply = await call("/commit", { path: received.pier.path, slug: "newpier", name: "A new pier" });
      assertEquals(reply.refused, null);
      assertEquals(reply.answer.slug, "newpier");
      const literal = await world.entities.literal.findOneOrFail({ slug: "newpier" }, { populate: ["symbols"] });
      assertEquals(literal.traits.includes("SOURCED"), true);
      assertEquals(literal.trait.SOURCED.file, received.pier.path);
      assertEquals(literal.trait.SOURCED.hash.length, 16);
      assertEquals(literal.symbols.getItems().map((symbol) => symbol.slug).sort(), ["asset", "kind.shot", "source.camera"]);
      const plan = await world.call("/plan", { asset: "newpier" });
      assertEquals(plan.at(-1).mark, "kept");
      assertEquals(plan.at(-1).file, received.pier.path);
      const taken = (await world.entities.note.takes()).find((take) => take.asset === "newpier");
      assertEquals({ id: taken.id, seconds: taken.seconds, rate: taken.rate, width: taken.width, height: taken.height, sounds: taken.sounds }, {
        id: received.pier.id,
        seconds: 4,
        rate: 24,
        width: 640,
        height: 360,
        sounds: false,
      });
    });

    await t.step("a commit refuses what it would destroy, what it cannot find and a kind the streams do not allow", async () => {
      assertEquals((await call("/commit", { path: received.pier.path, slug: "mara" })).refused.includes('"mara" stands as a asset that is not sourced'), true);
      assertEquals((await call("/commit", { path: "intake/none.mp4" })).refused, '[vega] "intake/none.mp4" is not in the intake — receive it first');
      assertStringIncludes((await call("/commit", { path: received.pier.path, slug: "x", kind: "voice" })).refused, "cannot be a voice — its streams allow shot");
      assertStringIncludes((await call("/commit", { slug: "x" })).refused, "a commit");
      assertEquals(await world.entities.literal.findOne({ slug: "x" }), null);
    });

    await t.step("the media route answers the whole file 200 and a range 206, from a stream", async () => {
      const pier = await freight("pier.mp4");
      const whole = await send(`/media/${received.pier.id}`);
      assertEquals(whole.status, 200);
      assertEquals(whole.headers.get("content-type"), "video/mp4");
      assertEquals(whole.headers.get("accept-ranges"), "bytes");
      assertEquals(whole.headers.get("content-length"), String(pier.length));
      assertEquals(new Uint8Array(await whole.arrayBuffer()), pier);

      const first = await send(`/media/${received.pier.id}`, { headers: { range: "bytes=0-99" } });
      assertEquals(first.status, 206);
      assertEquals(first.headers.get("content-range"), `bytes 0-99/${pier.length}`);
      assertEquals(first.headers.get("content-length"), "100");
      assertEquals(first.headers.get("accept-ranges"), "bytes");
      assertEquals(new Uint8Array(await first.arrayBuffer()), pier.subarray(0, 100));

      const tail = await send(`/media/${received.pier.id}?token=abc`, { headers: { range: "bytes=-50" } });
      assertEquals(tail.status, 206);
      assertEquals(tail.headers.get("content-range"), `bytes ${pier.length - 50}-${pier.length - 1}/${pier.length}`);
      assertEquals(new Uint8Array(await tail.arrayBuffer()), pier.subarray(pier.length - 50));

      const open = await send(`/media/${received.pier.id}`, { headers: { range: `bytes=${pier.length - 10}-` } });
      assertEquals(open.status, 206);
      assertEquals(new Uint8Array(await open.arrayBuffer()), pier.subarray(pier.length - 10));

      const past = await send(`/media/${received.pier.id}`, { headers: { range: `bytes=${pier.length}-` } });
      assertEquals(past.status, 416);
      assertEquals(past.headers.get("content-range"), `bytes */${pier.length}`);
      await past.body?.cancel();

      const gone = await send("/media/no-such-file");
      assertEquals(gone.status, 404);
      assertStringIncludes(await gone.text(), "no file no-such-file");
    });

    await t.step("a freight File of the daemon is reachable by its id as well", async () => {
      const voice = await world.entities.file.findOneOrFail({ path: "voice.m4a" });
      const response = await send(`/media/${voice.id}`, { headers: { range: "bytes=0-9" } });
      assertEquals(response.status, 206);
      assertEquals(response.headers.get("content-type"), voice.mime);
      assertEquals(new Uint8Array(await response.arrayBuffer()), (await freight("voice.m4a")).subarray(0, 10));
    });

    await t.step("a sound keeps a media type a browser plays, and a committed kind is the one asked", async () => {
      const [landed, probed] = await events(await drop("/receive", "voice.m4a", await freight("voice.m4a")));
      assertEquals(landed.mime, "audio/mp4");
      assertEquals(probed.kinds, ["music", "voice"]);
      assertEquals({ kind: probed.kind, mime: probed.mime, seconds: probed.seconds, pictures: probed.pictures, sounds: probed.sounds }, {
        kind: "music",
        mime: "audio/mp4",
        seconds: 11,
        pictures: false,
        sounds: true,
      });
      assertEquals(probed.width, undefined);
      assertEquals(probed.rate, undefined);
      received.voice = probed;
      const file = await world.entities.file.findOneOrFail({ id: probed.id });
      assertEquals(file.mime, "audio/mp4");
      const served = await send(`/media/${probed.id}`);
      assertEquals(served.headers.get("content-type"), "audio/mp4");
      await served.body.cancel();
      const reply = await call("/commit", { path: probed.path, slug: "newvoice", kind: "voice" });
      assertEquals(reply.refused, null);
      const literal = await world.entities.literal.findOneOrFail({ slug: "newvoice" }, { populate: ["symbols"] });
      assertEquals(literal.symbols.getItems().map((symbol) => symbol.slug).includes("kind.voice"), true);
      const taken = (await world.entities.note.takes()).find((take) => take.asset === "newvoice");
      assertEquals({ sounds: taken.sounds, width: taken.width, rate: taken.rate }, { sounds: true, width: undefined, rate: undefined });
    });

    await t.step("a recording that is only sound is answered as audio, whatever its container says", async () => {
      const webm = join(await Deno.makeTempDir({ prefix: "vega-import-" }), "sound-120000.webm");
      await engine.run({
        inputs: [{ path: join(FREIGHT, "voice.m4a"), options: ["-t", "1"] }],
        graph: null,
        maps: [],
        output: { path: webm, options: ["-c:a", "libopus"] },
        seconds: 1,
      });
      const [landed, probed] = await events(await drop("/receive", "sound-120000.webm", await Deno.readFile(webm)));
      assertEquals(landed.mime, "video/webm");
      assertEquals({ kind: probed.kind, mime: probed.mime, pictures: probed.pictures, sounds: probed.sounds }, { kind: "music", mime: "audio/webm", pictures: false, sounds: true });
    });

    await t.step("a still is a still, a still with alpha a sticker", async () => {
      const [, mara] = await events(await drop("/receive", "mara.png", await freight("mara.png")));
      const [, gull] = await events(await drop("/receive", "gull.png", await freight("gull.png")));
      assertEquals({ kind: mara.kind, seconds: mara.seconds, alpha: mara.alpha, width: mara.width, height: mara.height }, { kind: "still", seconds: 0, alpha: false, width: 480, height: 720 });
      assertEquals({ kind: gull.kind, seconds: gull.seconds, alpha: gull.alpha, mime: gull.mime }, { kind: "sticker", seconds: 0, alpha: true, mime: "image/png" });
      received.mara = mara;
      received.gull = gull;
      assertEquals((await call("/commit", { path: gull.path, slug: "newgull" })).refused, null);
      assertEquals((await call("/commit", { path: mara.path, slug: "newmara", kind: "sticker" })).refused, null);
      const kinds = async (slug) =>
        (await world.entities.literal.findOneOrFail({ slug }, { populate: ["symbols"] })).symbols.getItems().map((symbol) => symbol.slug).filter((one) => one.startsWith("kind."));
      assertEquals(await kinds("newgull"), ["kind.sticker"]);
      assertEquals(await kinds("newmara"), ["kind.sticker"]);
    });

    await t.step("a strip has the asked count of frames and is made once", async () => {
      const before = called.strip;
      const first = await send(`/strip/${received.pier.id}?count=8&height=90&token=abc`);
      assertEquals(first.status, 200);
      assertEquals(first.headers.get("content-type"), "image/png");
      const picture = new Uint8Array(await first.arrayBuffer());
      assertEquals(dimensions(picture), { width: 1280, height: 90, type: 2 });
      assertEquals(called.strip, before + 1);
      const again = new Uint8Array(await (await send(`/strip/${received.pier.id}?count=8&height=90`)).arrayBuffer());
      assertEquals(again, picture);
      assertEquals(called.strip, before + 1);
      const wider = new Uint8Array(await (await send(`/strip/${received.pier.id}?count=4&height=90`)).arrayBuffer());
      assertEquals(dimensions(wider).width, 640);
      assertEquals(called.strip, before + 2);
      const kept = [];
      for await (const entry of Deno.readDir(join(mode.mountpoint.absolute, "strips"))) kept.push(entry.name);
      assertEquals(kept.length, 2);
      const pier = await world.entities.file.findOneOrFail({ id: received.pier.id });
      assertEquals(kept.sort(), [`${pier.hash.slice(0, 16)}.4x90.png`, `${pier.hash.slice(0, 16)}.8x90.png`]);
      assertEquals(await world.entities.file.count({ path: { $like: "strips/%" } }), 0);
    });

    await t.step("a poster is one frame, a still strips as copies of itself, a sound has no frames", async () => {
      const poster = new Uint8Array(await (await send(`/poster/${received.pier.id}?height=180`)).arrayBuffer());
      assertEquals(dimensions(poster), { width: 320, height: 180, type: 2 });
      const stills = new Uint8Array(await (await send(`/strip/${received.gull.id}?count=3&height=64`)).arrayBuffer());
      assertEquals(dimensions(stills), { width: 192, height: 64, type: 6 });
      const sound = await send(`/strip/${received.voice.id}?count=4&height=64`);
      assertEquals(sound.status, 422);
      assertStringIncludes(await sound.text(), "holds no picture");
      const wrong = await send(`/strip/${received.pier.id}?count=0&height=64`);
      assertEquals(wrong.status, 400);
      assertStringIncludes(await wrong.text(), "/count");
    });

    await t.step("peaks are numbers between 0 and 1, made once", async () => {
      const before = called.peaks;
      const first = await call("/peaks", { id: received.voice.id, buckets: 16 });
      assertEquals(first.refused, null);
      assertEquals(first.answer.length, 16);
      assert(first.answer.every((one) => typeof one === "number" && one >= 0 && one <= 1));
      assert(first.answer.some((one) => one > 0.3));
      const again = await call("/peaks", { id: received.voice.id, buckets: 16 });
      assertEquals(again, first);
      assertEquals(called.peaks, before + 1);
      assertEquals((await call("/peaks", { id: received.voice.id, buckets: 32 })).answer.length, 32);
      assertEquals(called.peaks, before + 2);
      assertStringIncludes((await call("/peaks", { id: received.pier.id, buckets: 8 })).refused, "holds no sound");
      assertStringIncludes((await call("/peaks", { id: received.voice.id, buckets: 0 })).refused, "/buckets");
      assertStringIncludes((await call("/peaks", { id: "no-such-file", buckets: 8 })).refused, "no file no-such-file");
    });

    await t.step("a broken file and a file of no known kind are sentences, and nothing of them stays", async () => {
      const before = await world.entities.file.count({});
      const [landed, refused] = await events(await drop("/receive", "notes.mp4", new TextEncoder().encode("this is not a movie\n")));
      assertEquals(landed.stage, "received");
      assertEquals(Object.keys(refused), ["refused"]);
      assertStringIncludes(refused.refused, '"notes.mp4" is no picture, no movie and no sound the intake can read');
      assertStringIncludes(refused.refused, "ffprobe");
      assertEquals(refused.refused.includes(mode.mountpoint.absolute), false);
      const [unknown] = await events(await drop("/receive", "notes.txt", new TextEncoder().encode("hello")));
      assertStringIncludes(unknown.refused, '"notes.txt" is no picture, no movie and no sound the intake takes');
      const [empty] = await events(await send("/receive", { method: "POST", headers: { "x-viva-name": "empty.mp4" } }));
      assertStringIncludes(empty.refused, "came with no bytes");
      const [nameless] = await events(await send("/receive", { method: "POST", body: "x" }));
      assertStringIncludes(nameless.refused, "x-viva-name");
      assertEquals(await world.entities.file.count({}), before);
      const held = [];
      for await (const entry of Deno.readDir(join(mode.mountpoint.absolute, "intake"))) held.push(entry.name);
      assertEquals(held.some((name) => name.startsWith("notes.")), false);
    });

    await t.step("a take brought in turns its asset's mark to kept", async () => {
      assertEquals((await world.call("/plan", { asset: "dusk" })).at(-1).mark, "never");
      const dusk = await freight("dusk.mp4");
      const [landed, probed, kept] = await events(await drop("/bring", "dusk.mp4", dusk, { "x-viva-asset": "dusk" }));
      assertEquals([landed.stage, probed.stage, kept.stage], ["received", "probed", "kept"]);
      assertEquals(kept.asset, "dusk");
      assertEquals(kept.mark, "kept");
      const plan = await world.call("/plan", { asset: "dusk" });
      assertEquals(plan.at(-1).mark, "kept");
      assertEquals(plan.at(-1).stamp, kept.stamp);
      assertEquals(plan.at(-1).file, probed.path);
      const taken = (await world.entities.note.takes()).find((take) => take.asset === "dusk");
      assertEquals({ id: taken.id, file: taken.file, seconds: taken.seconds, width: taken.width, height: taken.height }, { id: probed.id, file: probed.path, seconds: 9, width: 540, height: 960 });
      const served = await send(`/media/${taken.id}`, { headers: { range: "bytes=0-99" } });
      assertEquals(new Uint8Array(await served.arrayBuffer()), dusk.subarray(0, 100));
    });

    await t.step("a take is brought only for an asset that has none and is not sourced", async () => {
      const bring = async (slug) => (await events(await drop("/bring", "dusk.mp4", await freight("dusk.mp4"), slug === null ? {} : { "x-viva-asset": slug })))[0].refused;
      assertStringIncludes(await bring("dusk"), 'keeps a take at');
      assertStringIncludes(await bring("newpier"), "is sourced");
      assertStringIncludes(await bring("nothing-here"), 'no literal named "nothing-here"');
      assertStringIncludes(await bring("harbour.dawn.0"), "is a use");
      assertStringIncludes(await bring(null), "x-viva-asset");
    });

    await t.step("the package's fonts are one base address: a sheet and each face's file", async () => {
      const sheet = await send("/fonts?token=abc%2B1");
      assertEquals(sheet.headers.get("content-type"), "text/css; charset=utf-8");
      const css = await sheet.text();
      assertStringIncludes(css, '@font-face { font-family: "Inter"; src: url("/daemon/vega/mode/asset/import/fonts/Inter/Inter-Variable.ttf?token=abc%2B1");');
      const files = [...css.matchAll(/url\("([^"?]+)\?token=abc%2B1"\)/g)].map((found) => found[1]);
      assertEquals(files.length, 3);
      for (const path of files) {
        const font = await send(path.slice("/daemon/vega/mode/asset/import".length) + "?token=abc%2B1");
        assertEquals(font.status, 200);
        assertEquals(font.headers.get("content-type"), "font/ttf");
        assertEquals(new Uint8Array(await font.arrayBuffer()), await Deno.readFile(join(FONTS, path.split("/fonts/")[1])));
      }
      assertEquals((await (await send("/fonts")).text()).includes("token"), false);
      const missing = await send("/fonts/Inter/OFL.txt");
      assertEquals(missing.status, 404);
      await missing.body.cancel();
      const traversal = await send("/fonts/%2E%2E/Inter-Variable.ttf");
      assertNotEquals(traversal.status, 200);
      await traversal.body?.cancel();
    });

    await t.step("a surface builds an address from the mode's connection and the access token", () => {
      const connection = new Connection("http://127.0.0.1:2501").branch("/daemon/vega/mode/asset/import");
      assertEquals(
        connection.url.branch(`/media/${received.pier.id}`).with({ token: "a.b-c" }).absolute,
        `http://127.0.0.1:2501/daemon/vega/mode/asset/import/media/${received.pier.id}?token=a.b-c`,
      );
      assertEquals(
        connection.url.branch(`/strip/${received.pier.id}`).with({ count: 8, height: 90, token: "a.b-c" }).absolute,
        `http://127.0.0.1:2501/daemon/vega/mode/asset/import/strip/${received.pier.id}?count=8&height=90&token=a.b-c`,
      );
    });

    await t.step("what landed is under the mountpoint and the freight is not touched", async () => {
      const kinds = [];
      for await (const entry of Deno.readDir(mode.mountpoint.absolute)) kinds.push(entry.name);
      assertEquals(kinds.sort(), ["intake", "peaks", "strips"]);
      assertEquals((await Deno.readFile(join(FREIGHT, "pier.mp4"))).length, 382180);
    });
  } finally {
    await engine.close();
    await world.stop();
  }
});
