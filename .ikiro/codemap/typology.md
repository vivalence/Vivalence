---
paths: ["subsystems/typology/**", "systems/runtime/**", "systems/anima/**", "systems/ghost/**"]
---
<!-- limit: 1500 chars -->
# typology — ask before touching core types

Less is More, Code is Data, Schema is God. `cast` or die · `as` however · `fromm` from inside.

- Typology imports no runtime and no paladin. `Deno.*` only in a server `shard/`.
- `gestalten/belt/` spreads onto the root. An explicit export shadows an `export *`; two of one name drop it, silently.
- `mod.ts` and `mod.client.js` are swapped by paladin's bundle. A load-time `v.x =` un-shakes the client bundle.
- `v` is typebox, never zod: bounds are options, a literal is `v.const`. `cast` never validates, `.faults()` does.
- Schematics read `v.primitives.<group>.<Name>` and `v.traits.<entity>.<NAME>`. A new field takes its siblings' optionality.
- `branch(signature, vector)` attaches live and returns the child; onto a seated path it copies. `graft` copies. One effect per node.
- `fire` reads declared arity. `*` catches a miss at any depth. A root `use` runs first.
- A datamap scope narrows the caller's where. An ownerless scoped write throws.
- One identity map per runtime. A load is one `/find`. A push needs an open `.subscribe(where)` on a route with `datamap.reactive`; mode routes have none.
- Pipe fans out, Queue buffers, a nanostore holds.

```js
// subsystems/typology/schematics/primitives/conversation.js:4
  v.const("handshake"),
```
