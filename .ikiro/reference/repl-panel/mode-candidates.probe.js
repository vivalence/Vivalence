import { Controller, Cortex, Signal, Span, shard, steer, v } from "@vivalence/typology";
import paladin, { factories, lifecycle } from "@vivalence/paladin";
import { mountMode } from "@vivalence/runtime/scenarios";
import * as ghost from "@vivalence/ghost";
import { hello } from "@vivalence/ghost/scenarios";
import * as oracle from "../../../commons/playground/chaosmonkey/oracle/oracle.viva.js";

const asked = (entities) =>
  steer.dispatch.execute(shard.candidates, { entities, input: { typed: "" } }, new Signal("mode"));

const shown = (found) => ({
  faults: [...v.faults(v.primitives.signatures.Found, found)].length,
  count: found.count,
  written: found.candidates.map(ghost.belt.catalog.written),
});

const scenario = await mountMode(oracle, { cortex: new Cortex().register([]) });
console.log("runtime side:", JSON.stringify(shown(await asked(scenario.daemon.entities))));
await scenario.orm.close();

const eventually = async (predicate, ms) => {
  const deadline = Date.now() + ms;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting ${ms}ms`);
    await new Promise((wake) => setTimeout(wake, 25));
  }
};

const world = await hello.boot({ recipe: hello.DEMO, prefix: "viva-modes-" });
paladin.assign(world.env, "flag");
lifecycle.paladin.instance(paladin);
const instance = await factories.instance(paladin);
await paladin.ledger.registry.supply();
const mask = instance.client("ghost");
const clientDie = await ghost.client.factory({
  controller: new Controller({ stdout: new Span("ghost") }),
  mask,
  register: await paladin.ledger.registry.wire(mask),
  instance,
});
const first = () => clientDie.runtime.entities.terminal.$entities.get()[0];
await eventually(() => first() !== undefined && first().thread !== null, 30000);
const found = await asked(clientDie.runtime.entities);
console.log("client side:", JSON.stringify(shown(found)));
const catalog = ghost.shard.keymap.catalog(first().repl.commands);
console.log("asked /mode me:", JSON.stringify(ghost.belt.catalog.asked(catalog, "/mode me")));
const filled = ghost.belt.catalog.filling(
  "/mode me",
  ghost.belt.catalog.asked(catalog, "/mode me"),
  found.candidates.find((candidate) => candidate.slug === "srs/memo"),
);
console.log("filled:", JSON.stringify(filled));
console.log("ran:", await first().repl.dispatch(filled));
console.log("seated:", first().mode.reference.absolute);
clientDie.controller.kill("SIGTERM", "probe over");
await clientDie.controller.settled;
await world.stop();
Deno.exit(0);
