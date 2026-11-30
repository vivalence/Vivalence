# sidekick.nvim — what it is

Read by a subagent from the `main` tarball (5843 lines of Lua) and GitHub's public API. Nothing was run in Neovim: rendered strings come from the code and `tests/context_spec.lua`. Paths are relative to the plugin's root. Repo: created 2025-09-26, 2831 stars, 168 issues, of the 100 most commented 65 closed "not planned".

## two halves

1. NES: Copilot LSP proposes a next edit, drawn as a diff in the buffer.
2. CLI: a terminal split running claude, codex, gemini, opencode and others, with context sent into it.

## features

Commands (`lua/sidekick/commands.lua:10`): `:Sidekick nes apply|enable|disable|toggle|update|clear|jump` · `:Sidekick cli show|toggle|hide|close|focus|select|send|prompt`.

Keys the README suggests (the plugin sets none):

```
<tab>        jump to the suggestion, second press applies
<c-.>        focus the CLI / back
<leader>aa   toggle CLI          <leader>as   select a CLI
<leader>ad   close the session   <leader>ac   toggle claude
<leader>at   send {this}         <leader>af   send {file}
<leader>av   send {selection}    <leader>ap   prompt picker
```

Keys inside the terminal buffer (`lua/sidekick/config.lua:60`): `<c-f>` files picker, send · `<c-b>` buffers picker, send · `<c-p>` prompt picker · `<c-q>` to normal mode, again hides · `q` hides · `<c-z>` blur · `<c-h/j/k/l>` move between windows, passed to the CLI at an edge.

Context variables, as rendered (cursor on line 42 of `lua/app/user.lua`):

```
{file}         @lua/app/user.lua
{line}         @lua/app/user.lua :L42
{position}     @lua/app/user.lua :L42:C9
  linewise V   @lua/app/user.lua :L42-L47
{buffers}      - @lua/a.lua
               - @README.md
{diagnostics}  [ERROR] Undefined global `foo`. Lua Diagnostics. undefined-global @lua/app/user.lua :L42:C5-C8
{quickfix}     Quickfix: <title>
               - @src/a.lua :L2:C3 [E] Test error message
{selection}    the selected text, no fence, no path, indent removed
{function}     function setup @lua/app/user.lua :L10:C1
{class}        class User @lua/app/user.lua :L3:C1
```

- `{this}` in a file is `{position}`: only the location is sent, never the selected text. In a non-file buffer it is the word `this` plus the selection.
- `{a|b}`: the first name that renders non-empty. An empty variable fails the whole message: "Nothing to send."
- Per tool, locations are rewritten: claude gets `@lua/app/user.lua#L42-47` (`sk/cli/claude.lua:8`).
- The prompt picker lists only the prompts that render right now (`lua/sidekick/cli/ui/prompt.lua:41`).
- Context is read from the last visited window that is not the terminal (`lua/sidekick/cli/context/init.lua:193`).

Built-in prompts (`lua/sidekick/config.lua:125`): explain · fix · optimize · tests · document · review · diagnostics · diagnostics_all · changes, and one per variable.

## user flows

Next edit suggestion
1. Asked on leaving insert mode, after a normal-mode edit, after an apply. Debounced 300 ms.
2. A sign on the first line. Small same-size changes draw inline (deleted words struck, new words as virtual text); larger ones draw removed lines highlighted and new lines below.
3. `<tab>` jumps to the first hunk. `<tab>` again applies all edits of the buffer, then asks for the next (a chain).
4. `<esc>`, entering insert, or typing clears it. No per-hunk accept.

Opening a CLI
1. No session: a picker of tools, with icons for attached, started, installed, missing. One match is picked silently.
2. Window: right split of 80 columns by default; or left, top, bottom, float.
3. Hide keeps the process; close stops it. One session per tool per folder.
4. With tmux or zellij the session survives Neovim. A CLI already running in another tmux pane is found by its process and attached to with no window.

Sending context
1. Render the message. Show and focus the terminal.
2. Text is pasted into the terminal (`nvim_put`), a newline appended. Not submitted unless `submit=true`: it fills the CLI's input, the user presses enter.
3. It waits until the TUI looks ready (5 non-empty lines, stable 500 ms, or 5 s).

After the agent edits files
- A file watcher on the folders of open buffers runs `checktime`, debounced 100 ms. Buffers reload. No diff, no notice, no list.

Statusline: Copilot state, and a count of attached CLI sessions.

## what users say

Praise: a real terminal with the CLI's own TUI, a light layer, many agents.

Complaints, by how often they recur:
1. No review of the agent's edits in the editor. Issue 55 (26 reactions) asks for edits "as a diff in the buffers"; the author declined. People run claudecode.nvim beside it for diffs.
2. Keys in the terminal: escape is the CLI's interrupt and also vim's way out of insert. Scrolling under tmux. Shift-enter lost.
3. Session picking: asked for a tool every time; one session per tool per folder; "how to actually close a session".
4. Paste side effects: an enter sent too early, lost characters in multi-line pastes.
5. NES: suggestions at the wrong line, flicker, layout shifting; "I want to ask for it by pressing tab".
6. TUIs stutter inside Neovim's terminal.

Not found: Reddit threads, YouTube walkthroughs. One dotfiles repo read. GitHub discussions: page 1 of 4.

## code, where it is notable

- Context functions return highlighted text; the same value feeds the picker preview and the per-tool path rewrite.
- A session backend returns a command, which is wrapped in the one terminal: one send path for plain, tmux, zellij.
- Hacks: the "TUI is ready" guess; a scrollback overlay that swaps the buffer; command arguments evaluated as Lua.
- README and code disagree in six places (debounce, `<c-q>`, `{function}` format, "hunk-by-hunk").
