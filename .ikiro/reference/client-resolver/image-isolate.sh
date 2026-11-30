count() { find /deno-dir/npm -type f -name registry.json | wc -l; }
sed -i 's#jsr:@deno/loader@0.3.14#jsr:@deno/loader@0.5.0#' import_map.json
touch /tmp/marker
start=$(date +%s)
deno cache --config /viva/repository/deno.jsonc subsystems/paladin/mod.js >/dev/null 2>&1
echo "the CLI alone, lock missing one entry · $(( $(date +%s) - start )) s · registry.json held $(count)"
find /deno-dir/npm -type f -name registry.json -newer /tmp/marker -delete
echo "metadata deleted again · registry.json held $(count)"
touch /tmp/marker2
deno run -A --config /viva/repository/deno.jsonc /probe/pad.js npm:left-pad@1.3.0 2>&1 | grep "^npm:"
echo "loader 0.5.0, first uninstalled package · registry.json fetched $(find /deno-dir/npm -newer /tmp/marker2 -type f -name registry.json | wc -l)"
deno run -A --config /viva/repository/deno.jsonc /probe/pad.js npm:camelcase@8.0.0 2>&1 | grep "^npm:"
