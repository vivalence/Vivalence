import { Path } from "@vivalence/typology";
import { UserEntity } from "@vivalence/runtime";
import paladin from "@vivalence/paladin";
import { bench } from "../../../systems/runtime/tests/scenarios/bench.js";

const root = Deno.args[0];
const registry = await paladin.ledger.registry.supply();
await registry.mount(new Path(`${root}/assembly`), { owner: "@assembly", slug: "assembly" });
await registry.mount(new Path(`${root}/droneaid`), { owner: "@droneaid", slug: "droneaid" });

const modes = [];
for (const identifier of [
  "@assembly/domain/assembly",
  "@assembly/topology/guide",
  "@droneaid/topology/event",
  "@assembly/guide/player",
  "@droneaid/home/workshop",
]) {
  modes.push(await paladin.ledger.registry.accio(identifier));
}
const scenario = await bench({ modes });
const say = (label, value) => console.log(label, JSON.stringify(value));
const call = (connection, route, input = {}) => connection.call(`/mode/home/workshop${route}`, input);
try {
  say("modes", Object.entries(scenario.daemon.modes).map(([type, held]) => `${type}/${Object.keys(held)}`));
  say("home, unclaimed", await call(scenario.connection, "/home"));
  say("claim", (await call(scenario.connection, "/claim")).slug);
  const now = Temporal.Now.instant();
  const plain = (instant) => instant.toZonedDateTimeISO("Europe/Berlin").toPlainDateTime().round("second").toString();
  const set = await call(scenario.connection, "/event", {
    name: "Running now",
    start: plain(now.subtract({ minutes: 30 })),
    end: plain(now.add({ minutes: 30 })),
    zone: "Europe/Berlin",
    venue: "Lab",
    city: "Hamburg",
  });
  say("event", [set.slug, set.trait.SCHEDULED]);
  const ada = scenario.em.create(UserEntity, { slug: "ada" });
  await scenario.em.flush();
  await new Promise((done) => setTimeout(done, 200));
  const theirs = await scenario.connect(ada);
  say("home, ada after signup", await call(theirs, "/home"));
  say("home, admin", await call(scenario.connection, "/home"));
  await call(theirs, "/event", { name: "x" }).then(
    (value) => say("event by visitor", value),
    (error) => say("event by visitor refused", error.message),
  );
} finally {
  await scenario.teardown();
}
