import { specimen } from "@vivalence/typology";
import { join } from "@std/path";
import { provider } from "../provider/index.js";

const { describe, it, expect } = specimen;

const FREIGHT = new URL("../../../tests/topographies/harbour/freight/", import.meta.url).pathname;
const MARA = `${FREIGHT}mara.png`;
const PIER = `${FREIGHT}pier.mp4`;
const service = (statics = {}) => ({ manifest: { slug: "comfyui" }, statics });

const scripted = (script) => {
  const seen = { uploads: [], prompts: [], interrupts: 0, polls: 0 };
  const server = Deno.serve({ port: 0, hostname: "127.0.0.1", onListen: () => {} }, async (request) => {
    const url = new URL(request.url);
    if (url.pathname === "/upload/image") {
      const form = await request.formData();
      const file = form.get("image");
      seen.uploads.push({ name: file.name, bytes: file.size, overwrite: form.get("overwrite") });
      return Response.json({ name: file.name, subfolder: "", type: "input" });
    }
    if (url.pathname === "/prompt" && request.method === "POST") {
      const body = await request.json();
      if (script.invalid) {
        return Response.json({ error: { type: "prompt_outputs_failed_validation" }, node_errors: { 3: {} } }, { status: 400 });
      }
      seen.prompts.push(body);
      return Response.json({ prompt_id: "p1", number: 0, node_errors: {} });
    }
    if (url.pathname === "/history/p1") {
      seen.polls += 1;
      return Response.json(seen.polls < script.after ? {} : { p1: script.history });
    }
    if (url.pathname === "/interrupt") {
      seen.interrupts += 1;
      return Response.json({});
    }
    if (url.pathname === "/view") {
      seen.view = Object.fromEntries(url.searchParams);
      return new Response(await Deno.readFile(PIER), { headers: { "content-type": "video/mp4" } });
    }
    return new Response("not scripted", { status: 404 });
  });
  return { seen, address: `http://127.0.0.1:${server.addr.port}`, close: () => server.shutdown() };
};

const SUCCESS = {
  status: { status_str: "success", completed: true, messages: [] },
  outputs: { 3: { images: [{ filename: "dusk_00001.mp4", subfolder: "video", type: "output" }], animated: [true] } },
};

describe("comfyui provider — a ComfyUI over HTTP, scripted", () => {
  it("C-built: the provider is built without a call and says its address", () => {
    expect(provider(service()).about()).toEqual({ address: "http://127.0.0.1:8188", interval: 1000 });
    expect(provider(service({ address: "http://elsewhere:9000/", interval: 50 })).about()).toEqual({
      address: "http://elsewhere:9000",
      interval: 50,
    });
  });

  it("C-nothing: each call says that no ComfyUI answers at its address", async () => {
    const probe = Deno.listen({ port: 0, hostname: "127.0.0.1" });
    const address = `http://127.0.0.1:${probe.addr.port}`;
    probe.close();
    const comfyui = provider(service({ address, interval: 10 }));
    const sentence = `[comfyui] no ComfyUI answers at ${address}`;
    const said = async (call) => (await call().catch((error) => error)).message;
    expect((await said(() => comfyui.send({}))).startsWith(sentence)).toBe(true);
    expect((await said(() => comfyui.upload(MARA))).startsWith(sentence)).toBe(true);
    expect((await said(() => comfyui.follow("p1"))).startsWith(sentence)).toBe(true);
    expect((await said(() => comfyui.fetch({ filename: "a.mp4", subfolder: "", type: "output" }))).startsWith(sentence)).toBe(true);
    expect(await said(() => comfyui.send({}))).toContain(
      "— start one, or point VIVA_SERVICE_COMFYUI_ADDRESS at it (",
    );
  });

  it("C-calls: a prompt is uploaded for, sent, followed to its end and fetched", async () => {
    const server = scripted({ after: 3, history: SUCCESS });
    try {
      const comfyui = provider(service({ address: server.address, interval: 10 }));
      const name = await comfyui.upload(MARA);
      expect(name).toBe("mara.png");
      expect(server.seen.uploads).toEqual([{ name: "mara.png", bytes: (await Deno.stat(MARA)).size, overwrite: "true" }]);
      const prompt = { 3: { class_type: "WanVideo", inputs: { steps: 30 } } };
      const sent = await comfyui.send(prompt);
      expect(sent).toEqual({ id: "p1" });
      expect(server.seen.prompts[0].prompt).toEqual(prompt);
      expect(typeof server.seen.prompts[0].client_id).toBe("string");
      const ticks = [];
      const followed = await comfyui.follow(sent.id, { progress: (elapsed) => ticks.push(elapsed) });
      expect(followed).toEqual({ outputs: SUCCESS.outputs });
      expect(server.seen.polls).toBe(3);
      expect(ticks.length).toBe(2);
      const fetched = await comfyui.fetch(followed.outputs[3].images[0]);
      expect(server.seen.view).toEqual({ filename: "dusk_00001.mp4", subfolder: "video", type: "output" });
      expect(fetched.type).toBe("video/mp4");
      expect(fetched.bytes.length).toBe((await Deno.stat(PIER)).size);
    } finally {
      await server.close();
    }
  });

  it("C-refused: an answered error keeps its status and body, and a failed prompt keeps its reason", async () => {
    const invalid = scripted({ invalid: true });
    try {
      const message = (await provider(service({ address: invalid.address })).send({}).catch((error) => error)).message;
      expect(message.startsWith(`[comfyui] ${invalid.address}/prompt answered 400: `)).toBe(true);
      expect(message.includes("prompt_outputs_failed_validation")).toBe(true);
    } finally {
      await invalid.close();
    }
    const failing = scripted({
      after: 1,
      history: {
        status: { status_str: "error", completed: false, messages: [["execution_error", { exception_message: "out of memory" }]] },
        outputs: {},
      },
    });
    try {
      const failure = await provider(service({ address: failing.address, interval: 10 })).follow("p1").catch((error) => error);
      expect(failure.message).toBe("[comfyui] prompt p1 failed: out of memory");
    } finally {
      await failing.close();
    }
  });

  it("C-abort: an aborted follow interrupts the run and rejects with the signal's reason", async () => {
    const server = scripted({ after: 1000, history: SUCCESS });
    try {
      const control = new AbortController();
      const following = provider(service({ address: server.address, interval: 10 })).follow("p1", { signal: control.signal });
      setTimeout(() => control.abort(new DOMException("stopped", "AbortError")), 60);
      const failure = await following.catch((error) => error);
      expect(failure.name).toBe("AbortError");
      expect(server.seen.interrupts).toBe(1);
    } finally {
      await server.close();
    }
  });

  it("C-after: source is not mutated", async () => {
    const before = await Deno.readFile(MARA);
    const server = scripted({ after: 1, history: SUCCESS });
    try {
      const statics = { address: server.address, interval: 10 };
      await provider(service(statics)).upload(MARA);
      expect(statics).toEqual({ address: server.address, interval: 10 });
      expect(await Deno.readFile(MARA)).toEqual(before);
      expect(join(FREIGHT, "mara.png")).toBe(MARA);
    } finally {
      await server.close();
    }
  });
});
