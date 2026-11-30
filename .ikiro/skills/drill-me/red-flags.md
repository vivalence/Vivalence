<!-- limit: 1000 chars · source: github.com/cursor/plugins pstack/skills/architect/references/design-red-flags.md (MIT, Lauren Tan) -->
# red flags — screen every option and every stop

| flag | tell |
|---|---|
| shallow module | a caller coordinates several calls for one act |
| information leakage | one representation decided in two places |
| temporal decomposition | modules cut by run order, one invariant repeated |
| pass-through | forwards the same arguments, hides nothing |
| two ways to one task | whichever is found first gets copied |
| hand-synced list | adding an item edits several lists |
| off-sibling home | a home or signature no sibling uses |
| piggyback | one family reads another's events |
| foreign duty | a new key with no named reader |
| abstract option | no scenario, no owner |
