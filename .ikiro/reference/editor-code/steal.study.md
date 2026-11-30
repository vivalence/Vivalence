# steal — what the coding-agent editors say about the code mode

Read 12-02 by one subagent per source, from tarballs pinned by sha and from primary docs; nothing was run. A second subagent per source re-opened every cited ref and tried to refute it. 16 sources, 128 ideas: 45 confirmed, 83 corrected, 0 refuted. Where an idea was corrected, the corrected statement is the one below. The raw result (601 refs read, 130 not reachable) sat in the session scratchpad and is not kept.

Sources: Zed `zed-industries/zed@a95b361b` · VS Code `microsoft/vscode@95934b21` and `microsoft/vscode-copilot-chat@5863f5a7` · Claude Code docs and `coder/claudecode.nvim@8bcc7bb8` · Codex `openai/codex@0f5e7be1` (and `@7e8594fc`, `@56f63e4f` for the undo removal) · Aider `Aider-AI/aider@5dc9490b` · Cline `cline/cline@791d2389`, `@fa6a3452` · Roo `RooCodeInc/Roo-Code@b867ec91` · opencode `anomalyco/opencode@f4e363c8` · Cursor and Devin Desktop docs and changelogs · codecompanion `olimorris/codecompanion.nvim@564ca3f0` · avante `avante-corp/avante.nvim@f5061303` · gitsigns `lewis6991/gitsigns.nvim@68ba77c0` · Magit · lazygit `jesseduffield/lazygit@96afe669` · SWE-agent paper (arXiv 2405.15793v3) and `SWE-agent/mini-swe-agent@04d809ce` · OpenHands `@3fe4434c` · `codemirror/merge@d206cc87` · GitButler `gitbutlerapp/gitbutler@989c470d` · Azurite (Yoon and Myers, CMU).

## what changes in the design

| decision                         | before                         | after                                                     |
|----------------------------------+--------------------------------+-----------------------------------------------------------|
| his saves                        | show as hunks                  | fold into base unless they touch a pending hunk           |
| base birth                       | on the agent's first write     | same, from the bytes the tool read; `/run` included       |
| `/look`                          | moves his focus                | moves `agent`; his view moves only while he follows       |
| `/edit` input                    | one `{old, new, all}`          | `edits: [{old, new, count}]`, all or nothing              |
| `/edit` answer                   | the file's hunks               | one line, plus new parse errors and diagnostics           |
| volatile state                   | primer, rebuilt per request    | frozen on his message at send; the primer stays stable    |
| hunks                            | built on both sides            | built by the server; ids by content; take/drop compare-and-swap |
| a drop                           | an overwrite, unrecorded       | an event; reaches the model as "NOT on disk"; undoable    |
| per-turn undo                    | `/drop turn <id>`, any turn    | tail cut from a turn on, refused on a later overlap       |
| keys                             | `⌘Y` `⌘N` `⌘⇧Y`                | `⌘Y` take, `⌘⌥Z` drop, scoped by the selection            |

## his saves fold into base

Every product that reviews agent edits keeps the human's own edits out of review. Zed's ActionLog tags each buffer change with an author. A human change that intersects no pending hunk is replayed into `diff_base`, so it never becomes a hunk. One that intersects a hunk joins it (`crates/action_log/src/action_log.rs:348`, `:1178`; the test at `:1566` types inside an agent hunk and the hunk keeps its old text). VS Code does the same with `tryRebase` (`chatEditingTextModelChangeService.ts:401-410`). Overlap there means strictly intersecting ranges, an insert at the same offset, or an insert strictly inside a replacement; touching edges do not count. Cursor shipped the design's current answer and removed it in 2.5: "Manual edits no longer create in-line diffs" (cursor.com/changelog/2-5). Codex shows what goes wrong otherwise: its whole-tree undo overwrote the human's edits by design, and a test asserted it (`codex-rs/core/tests/suite/undo.rs:461`). Aider: "This keeps your edits separate from aider's edits, and makes sure you never lose your work" (aider.chat/docs/git.html).

The consequence: a drop can never write one of his bytes, and take-all means "keep the agent's work". `review.probe.js` runs this fold.

## a base is born from the bytes the tool read, never from a snapshot of the root

Codex took a ghost snapshot of the whole worktree at every turn and then deleted the feature. It warned past 240 s (`codex-rs/core/src/tasks/ghost_snapshot.rs:26`), needed thresholds of 200 files and 10 MiB (`codex-rs/git-utils/src/ghost_commits.rs:27-29`), and the removal took 3,251 lines out. Zed removed its per-message checkpoints because they made the agent slow or hang in large repositories (PR #65989, merged 2026-10-26). Codex's turn diff, built only from patch deltas, misses every shell write (`codex-rs/core/src/turn_diff_tracker.rs:47`). VS Code's docs say terminal changes are untracked, and its prompts forbid editing through the terminal (`anthropicPrompts.tsx:173`).

What we take: a base is born from the bytes `/edit` already read to match, or that `/write` replaces. Before `/run`, the mode reads the before-image of every pulled file with nothing pending. After `/run`, a changed one gets that before-image as its base. Any other file `/run` changed is listed in its answer and in the rail as "changed outside review", with no guessed base. That is Codex's "loud beats wrong". The primer tells the model to edit with `/edit` and `/write`, and to use `/run` for formatters and codemods.

## the agent has a position; his view moves only while he follows

Zed's `read_file` and every edit step set the project's agent location (`crates/agent/src/tools/read_file_tool.rs:543`). Each editor showing that buffer draws it as a collaborator cursor labelled "Agent". The view moves only while the workspace follows the agent. A local edit, selection or scroll ends following (`crates/editor/src/items.rs:256-269`), and cmd-enter sends and follows (`message_editor.rs:1071`). Claude Code gives the model no tool that opens or focuses a file. The IDE's open-file call carries `makeFrontmost` and `preview` (claudecode.nvim `PROTOCOL.md:198`). Devin Desktop v3.11.212 stopped opening agent-edited files by default. Cline reveals files with `preserveFocus: true`. VS Code: the agent's reads and edits never move the human's view.

What we take: `data.agent = {file, from, to}`, written by `/look`, `/edit` and `/write` and drawn as a hollow caret and a mark on the tab. `data.follow` is a boolean that any human key, click, scroll or selection clears. `/look` pulls the file onto the buffer into one preview tab, which the next `/look` replaces and which becomes a real tab when he edits or pins it. The answer tells the model where his focus is.

## three sets: tabs, pulled files, changes

Copilot Edits started with a working set capped at 10 files as an edit boundary. VS Code 1.98 removed the cap and narrowed the set to files modified with AI (code.visualstudio.com/updates/v1_98). Cursor 2.0 removed several @-context kinds because the agent "can now self-gather context". What we take: tabs are his attention, the model gets their paths and never their text, changes are the review set with no cap, and `/edit` needs no tab.

## the edit contract

- Input: `{path, edits: [{old, new, count}]}`. Every `old` is matched against the text as it stood before the call, overlaps are refused, and the call lands as one write or not at all. Zed takes an ordered list (`crates/agent/src/tools/edit_file_tool.rs:61`). In Morph's vendor benchmark, one call per file cut claude-sonnet-4.5 from 5.36 to 2.34 tool calls, but that was the apply-model arm; no exact-replace arm was measured.
- `count` replaces `all`. Roo's `expected_replacements` catches an over-match that `all` cannot (`src/core/tools/EditFileTool.ts:308`).
- Matching: exact after folding CRLF, with the file's own line endings written back. Only when nothing matches exactly do three rungs follow: trailing whitespace, then Unicode punctuation folded to ASCII, then curly quotes re-curled to the file's style. Each rung is accepted only at the expected count (Codex `codex-rs/apply-patch/src/seek_sequence.rs:2`; Roo's rungs; codecompanion `replace.lua:62-120`). codecompanion retired a seven-matcher ladder of 2,513 lines for 570 lines. opencode raised its block-anchor thresholds from 0.0 and 0.3 to 0.65 after PR #30932 found loose anchors deleting large parts of files. No anchors, no edit distance, no reindent of untouched lines. The rung that matched is tagged on the answer and on the hunk.
- Errors steer: "old occurs 3 times, at lines 12, 40 and 88: add context or raise count". On a miss there is no write. The answer says "already applied" when `new` is already in the file. Otherwise it gives the nearest lines, numbered as `/look` numbers them, and `diff(seen, disk)` when disk moved since the model last saw it. Zed can only say "read it again" there, because it stores an mtime.
- No read gate: Claude Code loosened its own four times (changelog 2.1.144, 2.1.160, 2.1.212, 2.1.327), and base makes a blind write reversible.
- No apply model: a miss stays loud. Relace lists hallucination and truncation among apply-model failures, and Cursor ships a "reapply" tool to escalate.
- Success answers one line (Zed #59335: "Edited {path} successfully"; the model knows what it wrote), plus what it did not write: new parse errors, new diagnostics, his edits inside the replaced region.
- Anthropic's SWE-bench agent reached 49% against a previous best of 45% with bash and this string-replace editor (anthropic.com/engineering/swe-bench-sonnet).

## the edit tool per model is measured, not assumed

VS Code never offers `replace_string_in_file` to GPT families; GPT families other than gpt-4o get `apply_patch`, and from gpt-5 on it is their only edit tool (`chatModelCapabilities.ts:198-212`). For unknown models it learns from a window of 100 outcomes (`editToolLearningStates.ts:17-30`). Aider's well-formed rates: Qwen2.5-Coder-32B 71.6% with diff and 99.6% with whole files (`polyglot_leaderboard.yml:211-218`, `:367-374`). What we take: log every `/edit` outcome per model (applied, the rung, missed, ambiguous). A `/patch` for GPT families is a later step, decided by that log.

## guards and feedback inside the answer

- SWE-agent's lint guard on edit: 18.0 with it, 15.0 without, 10.3 with no edit command (arXiv 2405.15793v3, Table 3). It covered syntax, indentation and undefined names, so the 3.0 points are not parse errors alone. Eventual edit success was 90.5%, and 57.2% after one failure (§5.2). What we take: parse the would-be text and refuse a write that adds a parse error, with the errors, the window as it would have been, and the original.
- Diagnostics are the set after the write minus the set before (Aider `linter.py`; opencode at most 20 per file and 5 other files, `src/lsp/diagnostic.ts:3`, `src/tool/write.ts:18`). For Deno that is `deno check` and `deno lint` on the one file; their cost is unmeasured.
- One round of test output took gpt-5 (high) from 52.0% to 88.0% on Aider's polyglot (`polyglot_leaderboard.yml:1717-1722`).

## tool outputs

- `/look` without a range answers the whole file under 16,000 chars, an outline above that (Zed outlines over 16,384 bytes, `crates/agent/src/outline.rs:10`), and cuts lines at 2,000 chars. Window ablation on SWE-bench Lite: 100 lines 18.0, 30 lines 14.3, whole file 12.7.
- `/find` answers from one `rg --count` pass: path:line:text when the matches span about 50 or fewer, files with counts otherwise, only the total over 100 files, closed by "End of matches". Summarized search scored 18.0 against 12.0 for iterative.
- `/run` answers the exit code first. Output under 10,000 chars comes whole; above that, the first 5,000 and the last 5,000 around "N characters elided" (mini-swe-agent `default.yaml:119`). The whole output spills to a file `/look` and `/find` can read. A timeout kills the process group and keeps what was printed. Codex's yield-and-handle for long commands is later.

## state rides the human's message

Anthropic's docs: "Cache hits require 100 percent identical prompt segments" (platform.claude.com, prompt caching). Codex renders world state relative to what the model last saw and appends only changes (`codex-rs/core/src/context/world_state/mod.rs:372`). Copilot freezes the user message's context at first send and caps attached context at a sixth of the budget (`agentPrompt.tsx:524`). Claude Code binds the selection to the message at Enter, and a queued message keeps its own. What we take: the primer keeps only what holds for the thread. Focus, carets, the selection, tabs, the agent's position, the pending summary and the ledger below go on his message, frozen at send.

Our `@buffer` part is not frozen: the harness embeds `ctx.part.buffer.data` each time the history replays (`systems/runtime/subjects/mode/traits/harness.js:296-308`). Stickers run against the persisted user turn (`harness.js:176-190`), but from `ctx.mode.stickers`, the conversation mode's vector. Freezing the code state is a core question.

## since the model's last turn

Each turn, VS Code tells the model which files the human undid or edited (`agentPrompt.tsx:783-796`). Cline main phrases a denial "The file was NOT modified and still contains its original content." The commit that added it documents the drift it fixed: the model built its next old_text on content that never landed. Zed pushed human edits to the model for ten weeks in three placements, then turned it off (#34615) and deleted it (#40495). What we take: a ledger of takes, drops with the dropped text marked NOT on disk, his saves as short diffs, and dropped turns, on his next message. His edits otherwise reach the model when an `/edit` misses, through `diff(seen, disk)`, never by push.

## hunks have one owner

The unified merge view runs `Chunk.build` once, then `Chunk.updateA` and `Chunk.updateB` over 1,000-character windows (`src/chunk.ts:97`, `src/unified.ts:73`). Its default `scanLimit` is 500, against an effectively unlimited one in a bare `Chunk.build` (`src/chunk.ts:171`, `src/diff.ts:466`). So the surface's chunks are not the server's. What we take: the server builds hunks with one exported `DIFF`, and the surface passes the same `DIFF` to paint. A hunk's id is a hash of its path, base text and disk text (codecompanion `baseline.lua:29`). Take and drop carry the id; a vanished id writes nothing and answers the current hunks. `apply(base, disk, H) === disk` is checked after every write. Whitespace is never ignored: VS Code's agent review sets it false, "so that undo/accept edits are correct" (`chatEditingTextModelChangeService.ts:518`).

`acceptChunk` writes the original and `rejectChunk` writes the document (`src/unified.ts:241-267`): our take and drop. VS Code's git extension stages and reverts with one `applyLineChanges` (`extensions/git/src/staging.ts:16`). Magit's `magit-diff-scope` is one table from (section, selection) to scope (`lisp/magit-diff.el:3598`).

## undo is an appended event

Azurite appends every change, the undo's own result included, to one record per file. A selective undo can then itself be undone (ICSE'15, p. 3). Its study found 9.5% of backtracking selective, 63% of that done by hand, and 96.7% within one session (CMU-ISR-15-103, pp. 75-76). Claude Code keeps 100 checkpoints, one per human prompt, and rewinds code and conversation separately. Codex replaced a turn count with `before_turn_id`, cutting that turn and every later one. Its TUI reopens the cut prompt in the composer. GitButler folds per-file blame ranges and refuses an operation a later owner's lines depend on (`crates/but-hunk-dependency/README.md:30-40`).

What we take: changes are `reduce(events)` over writes, saves, takes and drops. A drop records the disk text it removed, so it can be undone. `/drop turn <id>` cuts the tail from that turn on, refuses when a later writer touched its lines, and hands the prompt back to the draft. Drop deletes only a file the agent created, and only while disk still equals the agent's last write. Codex's restore deleted every new untracked file, `.vscode/settings.json` included (`ghost_commits.rs:822`).

## two writers at once

- An unsaved draft in his tab pauses the agent's write and asks him: save then edit, or discard then edit (Zed `crates/agent/src/tools/tool_permissions.rs:646`, commit e78ddcac).
- Propose-first is a set of path globs read as each write arrives, by default the files that steer the agent. Roo keeps its own rules and config ask-first even under auto-approve.
- GitButler keeps one owner table per working directory, and a write claims only the unowned hunks it touched (`crates/but-claude/src/hooks/mod.rs:455-474`). Two threads on one root need that.

## the surface

- Keys: Zed binds cmd-y to keep and cmd-alt-z to reject, the same chords as stage and git restore (`assets/keymaps/default-macos.json:224`, `:236`, `:298`). VS Code binds cmd-y and cmd-n, live only while the caret is in a change, then reveals the next one (`chatEditingEditorActions.ts:264`). Take and drop act on the selection's hunks, or on the hunk at the caret. After a verdict, the hunk now at the same ordinal is selected, and keys pressed before the redraw apply to it (lazygit's test `stage_hunks_with_rapid_keypresses.go`). The rail header reads "hunk 3 of 11".
- Rail entries are hunk groups: the hunks inside one function, or within 6 lines of each other. They are named "+6 −6 in buildDiff", "new buildDiff", or by the first changed line cut at 60 chars (codecompanion `checklist.lua:12`, `baseline.lua:11`).
- Comments are a third verdict: anchored to lines, gathered into one message, resolved by the agent's next write to those lines (codecompanion `gc`; VS Code's "Submit Feedback").
- Cursor 2.5 and Devin Desktop defaulted inline per-hunk controls off and moved review into a panel, keeping the inline controls as a toggle.
- A selection reaches the draft as `src/a.js#L40-52`, resolved once at send. Line numbers only: Copilot removed columns after a model read the wrong line numbers.

## later, with numbers behind them

- A repo map: Aider's found the right file in 70.3% of SWE-bench Lite tasks, in 1k to 4k tokens (aider.chat/2024/05/22/swe-bench-lite.html).
- A line-first diff through `DiffConfig.override`. Histogram beat Myers in 152 of 243 manual comparisons, against 41 (Nugroho et al., EMSE 2019, Table 11). Git's indent heuristic cut wrong slider placements from 65.9% to 2.2%.
- Moved code paired across hunks: VS Code requires at least 3 lines and histogram similarity above 0.90 (`computeMovedLines.ts:63-64`).
- Directory instructions attached on the first `/look` under a directory, once per thread (opencode `src/session/instruction.ts:192`).
