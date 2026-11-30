<!-- limit: 8000 chars -->
# codestyle

## the code expresses truth

A thing has one name: its address. `die.good.entities.user` is where it lives.
An alias is a second name, a helper beside the function a second place.

## a clean function

Everything on the page is used, and used here. Nothing is left lying around:
no variable for one use, no helper beside the function, no name without a home.

## a function is read in one pass

What it uses is in it or imported. What it does is written where it happens.
The reader never leaves the function to understand it.

```js
// systems/runtime/daemon/lifecycle/population.js:98 @020efa625
export async function authority(die) {
  die.good.authority = await die.register.authority //
    .provider(die.mask.authority, die.good.entities.user);
  die.good.aperture.use(shards.secure.authority(die.good.authority));
}
```

## functions that do

Runtime. A function that does is handed its subject and acts on it: `die`, `ctx`.
Steps stand apart, a blank line between them.

```js
// systems/runtime/daemon/lifecycle/resolution.js:4 @020efa625
export async function modes(die) {
  for (const mode of die.good.flatmodes()) {
    mode.aperture
      .use(shards.context.attach("mode", mode))
      .open("/status", async () => ({ code: "SUCCESS" }))
      .open("/manifest", async () => ({ ...mode.cake.manifest }));

    if (mode.cake.aperture) mode.aperture.descendants.push(mode.cake.aperture);

    for (const trait of mode.traits) {
      await die.variant.traits[trait]?.(mode, die.good);
    }

    die.good.aperture
      .branch(mode.mount.nature)
      .use(shards.secure.authorize())
      .descendants.push(mode.aperture);
  }
}
```

Syntax before a builtin function. One after another is `for…of`; together is a spread.

```js
// systems/runtime/subjects/runtime/lifecycle/2-resolution.js:9
export const services = (factory) => async (die, next) => {
  try {
    for (const service of die.runtime.services) await factory(service)(die);
    await next();
  } finally {
    for (const service of die.runtime.services) await service.controller.kill("SIGTERM");
  }
};
```

```js
    await Promise.all([...die.runtime.services].map((service) => factory(service)(die)));
```

What a function gives back is the thing itself, no wrapper around it.

```js
// modules/games/flashcards/methods/evaluate.js:1 @3255d1a41
export default async function evaluate({ scope, signal }, ctx) {
  return [
    await ctx.runtime.call("/review/unit", { scope, signal }),
    await ctx.runtime.call("/review/tag", { scope, signal }),
  ];
}
```

## functions that are tools

Typology. A tool is a plain function over data. It knows no `die`, no `ctx`.

```js
// subsystems/typology/gestalten/steer/dispatch.js:9
export const execute = (vector, context, signal = new Signal()) => {
  if (!(signal instanceof Signature)) signal = new Signal(signal);
  const [effect, carry] = traverse(vector, signal);
  if (!effect) throw new NotFound(signal);
  return carry(context, resolve(effect));
};
```

A tool that joins functions gives back a function.

```js
// subsystems/vector/controller/carry.js:29 @020efa625
export const chain = (first, second) => (context, next) =>
  first(context, () => second(context, next));
```

```js
// packages/shared/src/lib/fn.js:10 @41b5e832d
export const reduce = async (r, a) => {
  return await r.reduce(
    (f, fn) => f.then(fn), //
    Promise.resolve(a),
  );
};
```

A walk is a generator.

```js
// subsystems/typology/prototypes/signature.js:85 @020efa625
  *heritage() {
    let position = this;
    while (position) {
      yield position;
      position = position.trace;
    }
  }
```

## modules

### typology: a family of tools

The root gives everything twice: flat to use, named to reach.

```ts
// subsystems/typology/mod.ts:1
export * from "./prototypes/index.ts";
export * from "./gestalten/index.js";
export * from "./schematics/index.js";

export * as schematics from "./schematics/index.js";
export * as prototypes from "./prototypes/index.ts";
export * as gestalten from "./gestalten/index.js";
```

A family is a directory. Its index names its files, and a file is a namespace.
A file is one thing, named for it. A second thing is a second file, and the index names it.

```js
// subsystems/typology/gestalten/steer/index.js:1
export * as match from "./match.js";
export * as trie from "./trie.js";
export * as dispatch from "./dispatch.js";
export * as strategy from "./strategy.js";
```

```js
// subsystems/typology/gestalten/is/index.js:1
export * as prototypes from "./prototypes.js";
export * as primitives from "./primitives.js";
export * as scalars from "./scalars.js";
export * from "./prototypes.js";
export * from "./primitives.js";
export * from "./scalars.js";
```

A class is one file, named like the file. It imports a sibling by its file.

```js
// subsystems/typology/prototypes/signal.js:1
import { Signature } from "./signature.js";
import * as hash from "../gestalten/belt/hash.js";
import * as is from "../gestalten/is/scalars.js";

export class Signal extends Signature {
```

A schematic is a value, exported under its name.

```js
// subsystems/typology/schematics/scalars/index.js:8
export const Slug = v.string({ pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", title: "lowercase alphanumeric words joined by single dashes" }).desc("URL-compliant identifier").$id("Slug");
```

### runtime: a subject that runs

A subject is a directory and three lines.

```js
// systems/runtime/subjects/runtime/index.js:1
export { Runtime } from "./prototype.js";
export { factory } from "./factory.js";
export * as lifecycle from "./lifecycle/index.js";
```

```js
// systems/runtime/subjects/mode/index.js:1
export { factory } from "./factory.js";
export * as lifecycle from "./lifecycle/index.js";
export * as traits from "./traits/index.js";
```

Order lives in one list.

```js
// systems/runtime/subjects/mode/lifecycle/index.js:1
import { Vector } from "@vivalence/typology";
import * as population from "./1-population.js";
import * as resolution from "./2-resolution.js";

export { population, resolution };

export const execution = new Vector()
  .use(population.stdout)
  .use(population.acid)
  .use(population.providers)
  .use(population.core);

execution.affect(resolution.traits);
```

A step is a named export.

```js
// systems/runtime/subjects/runtime/lifecycle/1-population.js:19
export const registry = async (die, next) => {
  await paladin.ledger.registry.supply();
  die.register = await paladin.ledger.registry.wire(die.mask);
  paladin.instance.paladin.dormant.push(...die.register.dormant);
  await next();
};
```

A step that wraps the run holds `next` between `try` and `finally`.

```js
// systems/runtime/gestalten/shard/process.js:3
export const settle = async (die, next) => {
  try {
    await next();
  } catch (error) {
    die.controller.fault(error);
  } finally {
    die.controller.stop();
  }
};
```

A file holds imports and exports, nothing else.
What a function uses is defined in the function or comes from a module.
