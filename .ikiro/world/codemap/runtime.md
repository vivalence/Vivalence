---
paths: ["systems/runtime/**", "systems/ghost/subjects/client/**"]
---
<!-- limit: 1200 chars -->
# runtime — five subjects

- The runtime is a pure executive. Paladin masks, wires and maps; the runtime reads finished fields.
- A subject owns a directory under `subjects/`: `runtime` · `lighthouse` · `daemon` · `service` · `mode`.
- The runtime runs and owns services. Paladin hands tools, never spawns. A type is an address, a trait is an export.
- A mode is no process: a span and the daemon's stdout.
- An entity's traits are `string[]`. `v.<entity>.traits` is the one gate.
- A tools file exports tool Vectors only. The root armory is empty: a mode grafts what it uses.

```js
// systems/runtime/typology.js:23
export const lifecycle = {
  runtime: runtime.lifecycle,
  lighthouse: lighthouse.lifecycle,
  daemon: daemon.lifecycle,
  service: service.lifecycle,
  mode: mode.lifecycle,
};
// systems/runtime/subjects/runtime/lifecycle/index.js:27
  .use(integration.entities)
  .use(integration.metadata)
  .use(integration.cortex)
```
