#!/bin/sh
set -e
repo=$(cd "$(dirname "$0")/../../.." && pwd)
copy=$(mktemp -d)
for entry in "$repo"/* "$repo"/.env; do
  name=$(basename "$entry")
  case "$name" in subsystems|import_map.json|deno.jsonc|deno.lock) ;; *) ln -s "$entry" "$copy/$name" ;; esac
done
cp "$repo/import_map.json" "$repo/deno.jsonc" "$repo/deno.lock" "$copy/"
mkdir "$copy/subsystems"
for entry in "$repo"/subsystems/*; do
  name=$(basename "$entry")
  if [ "$name" = paladin ]; then cp -R "$entry" "$copy/subsystems/paladin"; else ln -s "$entry" "$copy/subsystems/$name"; fi
done
python3 "$repo/.ikiro/methods/apply-diffs.py" "$repo/.ikiro/quests/client-resolver.org" "* as code" --write --root "$copy" | tail -1
python3 "$repo/.ikiro/reference/client-resolver/cases.py" "$copy/subsystems/paladin/tests/bundler.test.js"
cd "$copy"
VIVA_REPOSITORY_MOUNT="$copy" DENO_DIR="$HOME/Library/Caches/deno" HOME=$(mktemp -d) \
  deno test -A --no-check --no-lock subsystems/paladin/tests/bundler.test.js 2>&1 \
  | sed 's/\x1b\[[0-9;]*m//g' | grep "^  [a-z].*\.\.\. \(ok\|FAILED\)\|^ok \|^FAILED"
rm -rf "$copy"
