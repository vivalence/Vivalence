---
paths: ["**/tests/**", "**/specimen/**", "**/fixtures/**"]
---
<!-- limit: 1100 chars -->
# testing — scenarios are the rigs, specimen is the toolbox

- Fewer, richer. A life-sized scenario gates. A new break is a fixture entry, never a file.
- An expectation never spells product content. It is read off the fixture or the live value.
- A reader of the world's files lands with one fixture the world made.
- A suite on a live port runs only if it listens: `{ ignore: !listening }`.
- An `/after` twitch is detached. Probe after it drains.
- A snapshot is data to look at and a drift alarm. What must hold, asserts.

```js
// systems/runtime/tests/cortex-contract.snapshot.test.js:10
  if (HOT) specimen.snapshot(pojo, { base: SNAPSHOTS, locate: file, parse: (value) => value });
  const frozen = JSON.parse(Deno.readTextFileSync(join(SNAPSHOTS, file)));
```
