#!/bin/sh
set -eu
copy="${1%/}"
case "$copy" in /Users/finn/vivalence/code/vivalence) echo "a copy, never the tree"; exit 1;; esac
here="$(cd "$(dirname "$0")/../../.." && pwd)"
appendix="$here/.ikiro/bak/quests/done/box-drivers-appendix-I-diffs.org"
mkdir -p "$copy/systems/ghost/skins/chrome/drivers" "$copy/systems/anima/src/skins/chrome/drivers"
python3 - "$appendix" "$copy" <<'PY'
import os, re, sys
text = open(sys.argv[1], encoding="utf-8").read()
copy = sys.argv[2] + "/"
moved = text.split("* moved")[1].split("* whole")[0]
for source, target in re.findall(r"^mv (\S+) \\\n\s+(\S+)$", moved, re.M):
    os.rename(copy + source, copy + target)
for path in re.findall(r"^rm (\S+)$", moved, re.M):
    os.remove(copy + path)
whole = text.split("* whole")[1].split("* diffs")[0]
for path, body in re.findall(r"#\+begin_src js\n// (\S+)   \(new\)\n(.*?)\n#\+end_src", whole, re.S):
    open(copy + path, "w", encoding="utf-8").write(body + "\n")
PY
box="$copy/systems/ghost/subjects/app/prototypes/box"
rmdir "$box/drivers" "$box/device/microphone" "$box/device/speaker" "$box/device" "$box"
python3 "$here/.ikiro/methods/apply-diffs.py" "$appendix" "* diffs" --write --root "$copy"
