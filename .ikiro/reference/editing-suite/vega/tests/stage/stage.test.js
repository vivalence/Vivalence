import { assert, assertEquals } from "@std/assert";
import { fromFileUrl, join } from "@std/path";
import { tokens } from "@vivalence/dapper";
import { look, stage } from "./serve.js";

const PROBE = fromFileUrl(new URL("./probe/", import.meta.url));
const SHOT = Deno.env.get("STAGE_SHOT") ?? join(Deno.makeTempDirSync({ prefix: "vega-stage-" }), "probe.png");

Deno.test({ name: "stage", sanitizeResources: false, sanitizeOps: false }, async (t) => {
  const staged = await stage({ mode: "asset/editor", data: { subject: "harbour" }, surface: { source: PROBE, mount: "Probe.svelte", slug: "stage-probe" } });
  staged.mode.aperture
    .open("/stage/broken", () => {
      throw new Error("broken on purpose");
    })
    .open("/stage/count", async function* (ctx) {
      for (let at = 0; at < ctx.input.upto; at += 1) yield { at };
    })
    .open("/stage/own", (ctx) => new Response(`own ${ctx.request.headers.get("range")}`, { status: 206, headers: { "content-type": "text/plain" } }));
  try {
    const [use] = (await staged.world.invoke("asset/editor", "/tree", {})).answer.filter((entry) => entry.use);
    const before = (await staged.world.entities.literal.findOne({ slug: use.use })).trait.PLACED.at;
    const [file] = await staged.world.entities.file.find({ path: "pier.mp4" });
    const [picture] = await staged.world.entities.file.find({ path: "mara.png" });
    const size = (await Deno.stat(file.mount)).size;

    const seen = await look(staged, {
      shot: SHOT,
      script: async (page) => {
        await page.until("document.querySelector('.stage-probe-save') && !document.querySelector('.stage-probe-save').disabled", 10000);
        await page.click(".stage-probe-save");
        await page.until("document.querySelectorAll('.stage-probe-pushes li').length > 0", 10000);
        await page.until("window.stage.flying === 0", 10000);
        return await page.evaluate(`(async () => {
          const { terminal, buffer } = window.stage.props;
          const counted = [];
          for await (const event of buffer.mode.connection.stream("/stage/count", undefined, { body: { upto: 3 } })) counted.push(event.at);
          const broken = await buffer.mode.connection.call("/stage/broken", {}).then(() => "answered", (error) => error.message);
          const whole = await fetch(terminal.client.runtime.attached("/file/${file.id}"), { headers: { range: "bytes=0-9" } });
          const own = await fetch(location.origin + "/daemon/vega/mode/asset/editor/stage/own", { headers: { range: "bytes=0-9" } });
          const { Connection, shard } = await import("@vivalence/typology");
          const importing = buffer.mode.daemon.modes.find((mode) => mode.type === "asset" && mode.slug === "import");
          const bytes = await (await fetch(terminal.client.runtime.attached("/file/${picture.id}"))).arrayBuffer();
          const uploaded = async (connection, name) => {
            const file = new File([bytes], name, { type: "image/png" });
            const events = [];
            const options = { method: "POST", raw: { body: file }, headers: { "x-viva-name": encodeURIComponent(name) } };
            for await (const event of connection.stream("/receive", undefined, options)) events.push(event);
            return events.map((event) => event.stage + " " + (event.refused ?? event.kind ?? event.path));
          };
          const plain = new Connection(terminal.client.runtime.remote, shard.transmitter.fetcher).branch(importing.reference.absolute);
          terminal.controller.stdout.log("logged on purpose");
          return {
            pushes: [...document.querySelectorAll(".stage-probe-pushes li")].map((item) => item.textContent),
            notified: window.stage.notified,
            data: buffer.data,
            counted,
            broken,
            thrown: window.stage.thrown.length,
            whole: { status: whole.status, type: whole.headers.get("content-type"), bytes: (await whole.arrayBuffer()).byteLength },
            own: { status: own.status, text: await own.text() },
            tree: [...document.querySelectorAll(".stage-probe-tree li")].length,
            moded: await uploaded(importing.connection, "moded.png"),
            plain: await uploaded(plain, "plain.png"),
            palette: window.stage.props.skin.palette,
            thread: { id: terminal.thread.id, mode: terminal.thread.mode.id, traits: terminal.thread.mode.traits },
            logged: window.stage.logged,
          };
        })()`);
      },
    });

    await t.step("the page mounts the bundled surface with no fault and no console error", () => {
      assertEquals(seen.faults, []);
      assertEquals(seen.logs, []);
    });

    await t.step("the surface reads /tree from its mode", async () => {
      assertEquals(seen.result.tree, (await staged.world.invoke("asset/editor", "/tree", {})).answer.length);
    });

    await t.step("a raw body uploads, the name in a header, on the mode's connection and on a plain one", async () => {
      assertEquals(seen.result.moded.map((event) => event.split(" ")[0]), ["received", "probed"]);
      assertEquals(seen.result.plain.at(-1), "probed still");
      const landed = await staged.world.entities.file.find({ path: { $like: "intake/%" } });
      assertEquals(landed.map((file) => file.path.split(".")[0]).sort(), ["intake/moded", "intake/plain"]);
    });

    await t.step("skin.palette is zone 2 of the page's theme; terminal.thread is the mode's; stdout logs", () => {
      assertEquals(seen.result.palette, tokens.kebab("northsea", "2"));
      assertEquals(seen.result.thread, { id: staged.mode.thread.id, mode: staged.mode.id, traits: staged.mode.manifest.traits });
      assertEquals(seen.result.logged, ["logged on purpose"]);
    });

    await t.step("a /save through daemon.call moves the literal and the subscription pushes it", async () => {
      const after = (await staged.world.entities.literal.findOne({ slug: use.use })).trait.PLACED.at;
      assertEquals(after, before + 6);
      assert(seen.result.pushes.includes(`update ${use.use} at ${after}`), seen.result.pushes.join(" | "));
    });

    await t.step("updateOne keeps the buffer's data and pushes it back: the set, the answer, the push", async () => {
      assertEquals(seen.result.data, { subject: "harbour", selected: [use.use] });
      assertEquals(seen.result.notified, 3);
      staged.world.em.clear();
      assertEquals((await staged.world.entities.buffer.findOne({ id: staged.mode.buffer.id })).data, seen.result.data);
    });

    await t.step("a yields route reads as an async iterator", () => {
      assertEquals(seen.result.counted, [0, 1, 2]);
    });

    await t.step("a route that throws answers 500, is sent again twice, and each throw is counted", () => {
      assert(seen.result.broken.includes("/daemon/vega/mode/asset/editor/stage/broken"), seen.result.broken);
      assertEquals(seen.result.thrown, 3);
      assertEquals(seen.thrown.length, 3);
    });

    await t.step("a File's bytes come whole, a Range asked or not", () => {
      assertEquals(seen.result.whole, { status: 200, type: file.mime, bytes: size });
    });

    await t.step("a mode's route that answers its own Response passes through on a GET", () => {
      assertEquals(seen.result.own, { status: 206, text: "own bytes=0-9" });
    });

    await t.step("the picture is written", async () => {
      assert((await Deno.stat(SHOT)).size > 0);
    });
  } finally {
    await staged.close();
  }
});
