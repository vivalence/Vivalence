import { specimen, shape, soma, Cortex } from "@vivalence/typology";
import { mountMode } from "@vivalence/runtime/scenarios";
import { belt } from "@vivalence/ghost";
import * as oracle from "../../../commons/playground/chaosmonkey/oracle/oracle.viva.js";

const seer = () => ({
  type: "dialogue",
  id: "dialogue-1",
  tune: [0.9, 0.3, 0.5],
  context: 200000,
  channels: {
    stream: {
      in: [{ type: "text" }],
      out: [{ type: "text" }],
      via: async () =>
        soma.drain({
          role: "assistant",
          parts: [{ type: "text", text: "the mist parts" }],
          meta: { state: "complete" },
        }),
    },
  },
});

let scenario;
const MOUNT = "/mode/chaosmonkey/oracle";
const HOME = "/daemon/test-daemon/mode/chaosmonkey/oracle";

specimen.beforeAll(async () => {
  scenario = await mountMode(oracle, { cortex: new Cortex().register([seer()]) });
});
specimen.afterAll(async () => {
  await scenario.orm.close();
});

// The wired client namespace (shape.connection.wire over metadata) — NOT the local
// shape.object the server holds. Guards the two bugs that kept the dock on "awaiting
// handshake": (1) stream leaves must carry `yields` so wire projects connection.stream
// not a buffered .call; (2) /metadata/harness must strip the mounted /harness branch.
specimen.describe("client harness wire — mode.harness.dialogue.stream streams over the wire", () => {
  specimen.it("/metadata/harness is faculties · primer · tools · stickers; the stream leaf carries yields in the faculties strip", async () => {
    const metadata = await scenario.authedConn.branch(MOUNT).call("/metadata/harness");
    specimen.expect(Object.keys(metadata)).toEqual(["faculties", "primer", "tools", "stickers"]);
    specimen.expect(metadata.faculties).toEqual(shape.strip(scenario.mode.aperture.branch("/harness")));
    specimen.expect(Object.keys(metadata.tools.branches)).toEqual(["daemon", "modes", "tool", "primer"]);
    const streamLeaf = metadata.faculties.branches.dialogue.branches.stream;
    specimen.expect(streamLeaf.effect?.yields).not.toBe(undefined);
  });

  specimen.it("the served map: the wired index × the thread's TOOLED · PRIMED × home, folded by ghost's belt", async () => {
    const metadata = await scenario.authedConn.branch(MOUNT).call("/metadata/harness");
    const lookup = `${HOME}/lookup`;
    const mode = { reference: { absolute: HOME }, implements: (trait) => trait === "HARNESS", metadata: { harness: metadata } };
    const thread = (TOOLED) => ({
      mode,
      trait: { HARNESSED: { slugging: "deep" }, TOOLED, PRIMED: {} },
    });
    const offered = belt.harness.served(thread({}), [mode]);
    const pruned = belt.harness.served(thread({ [lookup]: "none" }), [mode]);
    console.log(JSON.stringify({ offered, pruned: pruned.TOOLED }, null, 2));
    specimen.expect(offered.TOOLED).toEqual([
      { reference: lookup, valence: metadata.tools.branches.daemon.branches["test-daemon"].branches.mode.branches.chaosmonkey.branches.oracle.branches.lookup.effect.valence, load: "eager", state: "eager", key: null, offered: "eager", name: "/lookup" },
    ]);
    specimen.expect(pruned.TOOLED[0]).toMatchObject({ state: "none", key: lookup });
    specimen.expect(belt.harness.served(null, [])).toEqual({ TOOLED: [], PRIMED: [] });
  });

  specimen.it("wire projects an async-iterable that yields parsed packets", async () => {
    const metadata = await scenario.authedConn.branch(MOUNT).call("/metadata/harness");
    const harness = shape.connection.wire(scenario.authedConn.branch(`${MOUNT}/harness`), metadata.faculties);

    const packets = await scenario.scoped(async () => {
      const stream = harness.dialogue.stream({
        thread: scenario.fixtures.thread.id,
        parts: [{ type: "text", text: "what am i" }],
      });
      specimen.expect(!!stream?.[Symbol.asyncIterator]).toBe(true);
      const collected = [];
      for await (const packet of stream) collected.push(packet);
      return collected;
    });

    specimen.expect(packets.find((p) => p.event === "/turn/open")).toBeDefined();
    specimen.expect(packets.find((p) => p.event === "/part/delta")).toBeDefined();
    specimen.expect(packets.find((p) => p.event === "/turn/close")).toBeDefined();

    let turn = null;
    for (const packet of packets) turn = soma.pour(turn, packet);
    specimen.expect(turn.parts[0].text).toBe("the mist parts");
  });

  specimen.it("persists user + assistant turns through the streamed wire path", async () => {
    const metadata = await scenario.authedConn.branch(MOUNT).call("/metadata/harness");
    const harness = shape.connection.wire(scenario.authedConn.branch(`${MOUNT}/harness`), metadata.faculties);

    await scenario.scoped(async () => {
      const stream = harness.dialogue.stream({
        thread: scenario.fixtures.thread.id,
        parts: [{ type: "text", text: "again" }],
      });
      for await (const _ of stream) void _;
    });

    const turns = await scenario.scoped((em) =>
      em.find("TurnEntity", { thread: scenario.fixtures.thread.id }, { orderBy: { createdAt: "ASC" } }),
    );
    specimen.expect(turns.filter((t) => t.role === "user").length).toBeGreaterThanOrEqual(1);
    specimen.expect(turns.filter((t) => t.role === "assistant").length).toBeGreaterThanOrEqual(1);
  });
});
