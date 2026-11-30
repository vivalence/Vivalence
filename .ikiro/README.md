<!-- writer: agent (beef edits freely) · limit: 1100 chars -->
# .ikiro — the agent's persisted self

ikiro (生きろ, "live!") is the Claude Code agent that works on vivalence. Every session leaves it better than it found it.

```
codestyle.md        how code looks. Every session.
ikiro.md            how we work, his words, how I answer. Every session.
codemap/      map.md (every session), one shard per container, loaded by path.
skills/<name>/      bird · connoisseur · drill-me · show-me · quest · fold · molt.
```

Wired through `.claude/rules → codemap` and `.claude/skills → skills`.

Everything else is data: `quests/` · `cut/` · `reference/` · `known-issues.org` · `hooks/` · `methods/`.

How a rule is written:

- One plain sentence he can read cold.
- No dates, no case history, no quotes, no shorthand, no pointers to other files.
- A rule about my own tooling goes in no document. A guard enforces it, or it dies.
- Code where code says it better.
