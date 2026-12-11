---
paths: ["commons/**", "**/registry/**"]
---
<!-- limit: 900 chars -->
# commons · registry packages

- A `*.viva.js` is a package entry at `@commons/<type>/<slug>`. A view mounts by string.
- A hallucinator's request is pinned `provider.only`, no fallback.
- A service's engine is an npm dependency or its own `server/` image, never the root `Dockerfile`.
- A registry package is a barrel. Its tests run from the repo root, under the `testing` shard.
- A mode that leaves a recipe is pruned at the next boot (`belt.modes.prune`): its `Mode` entity, Surfaces and File entities are deleted, its buffers and threads lose their mode. A renamed slug is a mode that left.

```js
// commons/fixtures/memo/mode/memo.viva.js:27
  { slug: "memo", mount: "buffer/memo.jsx", mime: mime.tty.solid },
  { slug: "memo", mount: "buffer/Memo.svelte", mime: mime.dom.svelte },
```
