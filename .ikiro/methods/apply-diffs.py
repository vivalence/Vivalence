"""apply-diffs — every `#+BEGIN_SRC diff` hunk of one quest section as an exact-text replacement.

    python3 apply-diffs.py <quest.org> "<section heading>" [--write] [--root <dir>] [--skip path ...]

`--root` lands on a COPY (the replay law: a fresh copy, never the repo); without it the root is the repo.
REJECTED 10-08: a hard-coded root — a replay run from a copy with --write landed 11 ghost files in the repo.

A block's first line is `// <path>:<line> …`; a `…` INSIDE a `-` or context row matches any text within that row (a word-guard cut, 11-09); a context row so cut writes back the text it MATCHED, never the `…` (11-09, two test names landed cut); `…` lines split sub-hunks (a sub-hunk may repeat the `// <path>:<line>` head, skipped); `-`/`+`/` ` prefixes are old/new/context,
an empty line is empty context. A file not on disk is born from one block of `+` rows only, a blank row as `+` (12-12). A `…` that ends a row takes the rest of that row (12-12: it matched nothing, and the old row's tail stayed behind the new one). Per file: every anchor must match exactly once BEFORE anything is written
(apply-diffs law), and once more AFTER each earlier hunk of that file is staged: a hunk that mints a second
match for a later one is a MISS (11-20 a rename's `DaemonMask` turned twice, silently). Misses are listed by file and hunk head.
"""
import os, re, sys

ROOT = (sys.argv[sys.argv.index("--root") + 1].rstrip("/") + "/") if "--root" in sys.argv else "/Users/finn/vivalence/code/vivalence/"
quest, section = sys.argv[1], sys.argv[2]
write = "--write" in sys.argv
skip = set(sys.argv[sys.argv.index("--skip") + 1 :]) - {"--root"} if "--skip" in sys.argv else set()

text = open(quest, encoding="utf-8").read().split("\n")
start = next(i for i, line in enumerate(text) if line.strip() == section)
depth = len(section) - len(section.lstrip("*"))
end = next((i for i in range(start + 1, len(text)) if re.match(r"^\*{1,%d} " % depth, text[i])), len(text))
body = text[start:end]

blocks, i = [], 0
while i < len(body):
    if body[i].strip().lower() == "#+begin_src diff":
        j = i + 1
        while body[j].strip().lower() != "#+end_src": j += 1
        blocks.append(body[i + 1 : j]); i = j
    i += 1

def hunks(block):
    head = block[0]
    m = re.match(r"^// (\S+?):(\d+)", head)
    if not m: return None, []
    path = m.group(1)
    parts, cur = [], []
    for line in block[1:]:
        if line.strip() == "…": parts.append(cur); cur = []
        else: cur.append(line)
    parts.append(cur)
    out = []
    for part in parts:
        old, new = [], []
        sub = head
        if part and re.match(r"^// \S+:\d+", part[0]): sub, part = part[0], part[1:]
        for line in part:
            if line == "": old.append(""); new.append("")
            elif line[0] == "-": old.append(line[1:])
            elif line[0] == "+": new.append(line[1:])
            elif line[0] == " ": old.append(line[1:]); new.append(line[1:])
            else: old.append(line); new.append(line)
        while old and new and old[-1] == "" and new[-1] == "": old.pop(); new.pop()
        if old != new: out.append(("\n".join(old), "\n".join(new), sub))
    return path, out

def pattern(old):
    def cut(row):
        pieces = row.split("…")
        tail = "[^\\n]*" if len(pieces) > 1 and pieces[-1] == "" else ""
        body = pieces[:-1] if tail else pieces
        return "(" + "[^\\n]*?".join(re.escape(piece) for piece in body) + tail + ")"
    return re.compile("\n".join(cut(row) for row in old.split("\n")))

def fill(old, new):
    rows = old.split("\n")
    def sub(match):
        matched = dict(zip(rows, match.groups()))
        return "\n".join(matched[row] if "…" in row and row in matched else row for row in new.split("\n"))
    return sub

def count(content, old):
    return len(pattern(old).findall(content))

per_file = {}
for block in blocks:
    path, hs = hunks(block)
    if not path or path in skip: continue
    per_file.setdefault(path, []).extend(hs)

landed = missed = 0
for path, hs in per_file.items():
    full = ROOT + path
    try: content = open(full, encoding="utf-8").read()
    except FileNotFoundError:
        if len(hs) == 1 and hs[0][0] == "":
            if write:
                os.makedirs(os.path.dirname(full), exist_ok=True)
                open(full, "w", encoding="utf-8").write(hs[0][1] + "\n")
            landed += 1; print(f"{'BORN' if write else 'new   '}     1  {path}"); continue
        print(f"MISSING FILE {path}"); missed += len(hs); continue
    everywhere = "--replace-all" in sys.argv
    faults = [(h[2], count(content, h[0])) for h in hs if count(content, h[0]) != 1 and not (everywhere and count(content, h[0]) > 1)]
    if not faults and not everywhere:
        staged, met = content, set()
        for old, new, head in hs:
            if old in met: continue
            met.add(old)
            n = count(staged, old)
            if n != 1: faults.append((f"{head}  (after an earlier hunk of this file landed)", n)); break
            staged = pattern(old).sub(fill(old, new), staged, count=1)
    if faults:
        for head, n in faults: print(f"MISS {n}x  {head}")
        missed += len(faults); print(f"  → {path}: {len(hs) - len(faults)}/{len(hs)} would land, NOTHING WRITTEN"); continue
    if write:
        seen = set()
        for old, new, head in hs:
            if old in seen: continue
            seen.add(old)
            n = count(content, old)
            if n > 1: print(f"  ×{n}  {head}")
            content = pattern(old).sub(fill(old, new), content, count=0 if n > 1 else 1)
        open(full, "w", encoding="utf-8").write(content)
    landed += len(hs)
    print(f"{'LANDED' if write else 'ok    '} {len(hs):3d}  {path}")
print(f"\nfiles {len(per_file)} · hunks landed {landed} · missed {missed} · {'WRITTEN' if write else 'dry'}")
