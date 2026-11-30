"""quest.build — writes .ikiro/quests/workshop-home.org from a built copy of the droneaid package.

    python3 quest.build.py <built copy> <untouched copy> <quest.org>

A new file is a src block, whole. An edit is a diff block replayable by .ikiro/methods/apply-diffs.py.
"""
import difflib, os, sys

built, base, out = (arg.rstrip("/") for arg in sys.argv[1:4])
LANG = {".js": "js", ".svelte": "svelte", ".json": "json", ".md": "markdown"}
ORDER = ["topologies/event", "modes/home/workshop", "tests/render.js"]
EDITED = ["tests/rig.js", "instances/droneaid/instance.viva.json", "README.md"]

def fresh():
    held = []
    for top in ORDER:
        full = os.path.join(built, top)
        if os.path.isfile(full): held.append(top); continue
        for folder, _, names in sorted(os.walk(full)):
            for name in sorted(names):
                held.append(os.path.relpath(os.path.join(folder, name), built))
    return [path for path in held if not os.path.exists(os.path.join(base, path))]

def edit(path):
    old = open(os.path.join(base, path), encoding="utf-8").read().split("\n")
    new = open(os.path.join(built, path), encoding="utf-8").read().split("\n")
    blocks = []
    for group in difflib.SequenceMatcher(None, old, new, autojunk=False).get_grouped_opcodes(1):
        rows = [f"// {path}:{group[0][1] + 1}"]
        for tag, i1, i2, j1, j2 in group:
            if tag == "equal": rows += [" " + row for row in old[i1:i2]]
            else: rows += ["-" + row for row in old[i1:i2]] + ["+" + row for row in new[j1:j2]]
        blocks.append("#+begin_src diff\n" + "\n".join(rows) + "\n#+end_src")
    return "\n\n".join(blocks)

head = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "quest.head.org"), encoding="utf-8").read()
tail = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "quest.tail.org"), encoding="utf-8").read()
body = ["* as code", "", "Paths are under =~/.viva/registry/droneaid/=.", "", "** new files", ""]
for path in fresh():
    text = open(os.path.join(built, path), encoding="utf-8").read().rstrip("\n")
    body += [f"*** {path}", "", f"#+begin_src {LANG[os.path.splitext(path)[1]]}", text, "#+end_src", ""]
body += ["** edits", ""]
for path in EDITED:
    body += [edit(path), ""]
open(out, "w", encoding="utf-8").write(head.rstrip("\n") + "\n\n" + "\n".join(body) + "\n" + tail)
print("new files", len(fresh()), "edited", len(EDITED))
