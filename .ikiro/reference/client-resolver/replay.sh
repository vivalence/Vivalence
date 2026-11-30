#!/bin/sh
set -e
repo=$(cd "$(dirname "$0")/../../.." && pwd)
copy=$(mktemp -d)
mkdir -p "$copy/subsystems/paladin/gestalten/belt"
cp "$repo/import_map.json" "$copy/import_map.json"
cp "$repo/subsystems/paladin/gestalten/belt/bundle.js" "$copy/subsystems/paladin/gestalten/belt/bundle.js"
python3 "$repo/.ikiro/methods/apply-diffs.py" "$repo/.ikiro/quests/client-resolver.org" "* as code" --write --root "$copy"
cd "$repo"
deno run -A --no-lock --import-map "$copy/import_map.json" .ikiro/reference/client-resolver/urls.probe.js "$copy" 2>&1 \
  | grep -v "^Initialize\|is being ignored" \
  | sed -E 's#[^ ]*/editor-code-surface-[0-9a-f]+/##g'
rm -rf "$copy"
