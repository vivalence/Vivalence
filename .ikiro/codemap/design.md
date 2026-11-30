---
paths: ["systems/anima/**", "subsystems/dapper/**", "subsystems/drapes/**"]
---
<!-- limit: 1800 chars -->
# design — the surfaces

## anima — ghost with a DOM surface

- `src/client.js` runs ghost's app execution whole. `src/skins/chrome/<f>` twins ghost's: shared folders, never shared code. Shareable code is a ghost library.
- Keys live in the shown terminal's keyed `Show`.
- ⌥ reads `event.code`.
- iOS: one mounted input, never remounted, disabled or readonly.
- A view measures its own box in px, never the window. An effect keys on the store its writer flips.
- `<Show when={open}>` is the lifecycle. Animation is CSS. A gesture ends in one repl command.
- No row model: a section is a hand-written widget.
- Density scopes `[data-sec=X]`. A new control keeps its neighbour's kind, ink and size. A raw payload folds closed behind one summary line.
- A new class is grepped in `parts.css` first. A new part is seen under anima's own sheets, at phone and desk width, before it lands.
- Sizes are rem, the root size is the scale. No `dark`: we have themes.
- Hardware is owned once by the box's devices. A panel consumes `box.device.microphone`.
- One view per place.

## drapes · dapper

- Dapper is theming, drapes is DOM, sheets is TTY. Target code lives in the clients.
- A part never sees client: it reaches widgets via `ambient(key, schema)`.
- A library sits behind a drapes export, never our own. `solid-js` is `npm:solid-js@1.9.12/dist/solid.js`, exact.
- A view gets the terminal, never which vector called it.
- A theme resolves bridge, client mask, user `THEMED`.
- Grep the emitted `design().output.css`, never source. Every ink and ground pair passes on every theme.
