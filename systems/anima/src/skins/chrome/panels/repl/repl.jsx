import { createEffect, from, on, Show } from "solid-js";
import * as parts from "@vivalence/drapes/solid";
import { belt } from "@vivalence/ghost";
import * as ambient from "../../ambient/index.js";
import { chordText } from "../legend/legend.jsx";
import { previewing } from "../sidebar/sections.js";

export const LIMIT = 60;
export const PROMPT = "<< ";

export const rows = (catalog, typed) =>
  belt.catalog
    .completions(catalog, typed)
    .slice(0, LIMIT)
    .map(({ row: command, parts: marked }) => ({
      nature: command.nature,
      parts: marked.map((part) => ({ t: part.text, h: part.hit })),
      args: command.args ? "…" : "",
      val: "",
      chord: command.chord === "" ? "" : chordText(command.chord.split("/")),
      cur: false,
      fill: belt.catalog.reword(typed, belt.catalog.filled(command)),
    }));

export const pathed = (catalog, typed, thread, modes) => {
  const held = belt.catalog.pathing(catalog, typed, (nature) => belt.harness.indexed(thread, nature, modes));
  if (held === null) return null;
  const references = [...held.ticked, ...(held.filter === "" ? [] : [held.filter])];
  const changes = previewing(thread, held.nature, references, held.filter, held.options, modes);
  return {
    nature: held.nature,
    tag: `${held.nature.slice(1)} · enter ${changes.count}`,
    filter: held.filter,
    changes,
    items: held.options.map((option) => ({ label: option, signal: `${held.head} ${option}`, sub: "", cur: false, parts: parts.lit(held.filter, option) })),
    picked: (app, terminal, item) => pick(app, terminal, item.signal),
  };
};

export const offered = (candidates) => {
  if (candidates === null) return null;
  const items = candidates.candidates.map((candidate) => ({
    label: belt.catalog.written(candidate),
    sub: belt.catalog.said(candidate),
    cur: false,
    signal: belt.catalog.filling(candidates.draft, candidates, candidate),
    parts: parts.lit(belt.catalog.term(candidates.filter), belt.catalog.written(candidate)),
  }));
  return {
    nature: candidates.nature,
    tag: `${candidates.nature.slice(1)} · ${candidates.count}`,
    filter: belt.catalog.term(candidates.filter),
    items,
    picked: (app, terminal, item) =>
      complete(app, terminal, items.findIndex((held) => held.signal === item.signal)),
  };
};

export const choosing = (catalog, typed, thread, modes, candidates) => {
  const path = pathed(catalog, typed, thread, modes);
  if (path !== null) return path;
  const chooser = belt.catalog.choosing(catalog, typed);
  if (chooser === null) return offered(candidates);
  return {
    nature: chooser.nature,
    tag: chooser.nature.slice(1),
    filter: chooser.filter,
    items: chooser.options.map((option) => ({ label: option, signal: `${chooser.nature} ${option}`, sub: "", cur: false, parts: parts.lit(chooser.filter, option) })),
    picked: (app, terminal, item) => pick(app, terminal, item.signal),
  };
};

export const clamped = (selected, length) => Math.max(0, Math.min(selected, length - 1));

const pick = (app, terminal, signal) => {
  terminal.repl.submit(signal).catch((error) => terminal.controller.stdout.fault(error));
};

const complete = (app, terminal, index) => {
  app.bridge.$selected.set(index);
  terminal.repl
    .dispatch("/repl/complete")
    .catch((error) => terminal.controller.stdout.fault(error));
};

const ENTER = [
  [({ chosen }) => chosen !== null && chosen.items.some((item) => item.label === chosen.filter), (app, terminal, { typed }) => pick(app, terminal, typed)],
  [({ chosen }) => chosen !== null && chosen.items.length > 0, (app, terminal, { chosen, selected }) => chosen.picked(app, terminal, chosen.items[clamped(selected, chosen.items.length)])],
  [({ chosen }) => chosen !== null, (app, terminal, { typed }) => pick(app, terminal, typed)],
  [({ listed }) => listed.length === 0, (app, terminal, { typed }) => pick(app, terminal, typed)],
  [
    ({ typed }) => belt.catalog.word(typed).trim().includes(" "),
    (app, terminal, { typed }) => pick(app, terminal, typed),
  ],
  [({ listed, selected }) => listed[clamped(selected, listed.length)].fill !== listed[clamped(selected, listed.length)].nature, (app, terminal, { listed, selected }) => complete(app, terminal, clamped(selected, listed.length))],
  [() => true, (app, terminal, { listed, selected }) => pick(app, terminal, listed[clamped(selected, listed.length)].nature)],
];

export const enter = (app, terminal, catalog, typed) => {
  const held = { typed, chosen: choosing(catalog, typed, terminal.thread, app.client.runtime.entities.mode.$entities.get(), terminal.repl.candidates), listed: rows(catalog, typed), selected: app.bridge.selected };
  return ENTER.find(([test]) => test(held))[1](app, terminal, held);
};

const typing = (app, terminal, draft) => {
  app.bridge.$draft.set(draft);
  app.bridge.$selected.set(0);
  if (belt.catalog.worded(draft) !== null) return;
  terminal.repl.dispatch("/repl/close").catch((error) => terminal.controller.stdout.fault(error));
};

const spaced = (app, terminal, { typed }) => typing(app, terminal, `${typed} `);

const SPACE = [
  [({ path }) => path !== null, spaced],
  [
    ({ chosen }) => chosen !== null && chosen.items.length > 0,
    (app, terminal, { chosen, selected }) =>
      complete(app, terminal, clamped(selected, chosen.items.length)),
  ],
  [({ chosen }) => chosen !== null, spaced],
  [({ asked }) => asked !== null, spaced],
  [({ listed }) => listed.length === 0, spaced],
  [({ typed }) => belt.catalog.word(typed).includes(" "), spaced],
  [
    ({ listed, selected, typed }) => listed[clamped(selected, listed.length)].fill === typed,
    spaced,
  ],
  [
    () => true,
    (app, terminal, { listed, selected }) =>
      complete(app, terminal, clamped(selected, listed.length)),
  ],
];

export const space = (app, terminal, catalog, typed) => {
  const modes = app.client.runtime.entities.mode.$entities.get();
  const held = {
    typed,
    path: pathed(catalog, typed, terminal.thread, modes),
    chosen: choosing(catalog, typed, terminal.thread, modes, terminal.repl.candidates),
    asked: belt.catalog.asked(catalog, typed),
    listed: rows(catalog, typed),
    selected: app.bridge.selected,
  };
  return SPACE.find(([test]) => test(held))[1](app, terminal, held);
};

const Listed = (props) => {
  const app = ambient.app.consume();
  const terminal = ambient.terminal.consume();
  const typed = from(app.bridge.$draft);
  const selected = from(app.bridge.$selected);
  const focus = from(app.bridge.$focus);
  const candidates = from(terminal.repl.$candidates);
  createEffect(
    on(typed, (text) =>
      terminal.repl.ask(text).catch((error) => terminal.controller.stdout.fault(error)),
    ),
  );
  const drafted = (text) =>
    text === `${belt.catalog.word(typed())} `
      ? space(app, terminal, props.catalog, typed())
      : typing(app, terminal, belt.catalog.reword(typed(), text));
  const chooser = () => choosing(props.catalog, typed(), terminal.thread, app.client.runtime.entities.mode.$entities.get(), candidates());
  const listed = () => rows(props.catalog, typed());
  return (
    <>
      <parts.Field
        id="repl"
        data-focus="repl.input"
        kind="repl"
        focus={focus() === "repl.input"}
        value={belt.catalog.word(typed())}
        lead={<span class="pc">{PROMPT}</span>}
        onInput={drafted}
        onSubmit={() => enter(app, terminal, props.catalog, typed())}
      />
      <Show
        when={chooser() !== null}
        fallback={<parts.Catalog rows={listed()} selected={clamped(selected(), listed().length)} onFill={(row) => (row.fill !== row.nature ? complete(app, terminal, listed().findIndex((held) => held.nature === row.nature)) : pick(app, terminal, row.nature))} />}>
        <parts.Chooser items={chooser().items} changes={chooser().changes} selected={clamped(selected(), chooser().items.length)} onPick={(item) => chooser().picked(app, terminal, item)} />
      </Show>
    </>
  );
};

export function Repl() {
  const terminal = ambient.terminal.consume();
  const catalog = from(terminal.repl.$catalog);
  return (
    <Show when={catalog()} keyed>
      {(held) => <Listed catalog={held} />}
    </Show>
  );
}
