state() {
  echo "$1 · packages $(ls node_modules/.deno | wc -l) · node_modules $(du -sm node_modules | cut -f1) MB · deno dir $(du -sm ${DENO_DIR:-/deno-dir} | cut -f1) MB · rx $(awk '/eth0/ {print int($2/1048576)}' /proc/net/dev) MB"
}
deno --version | head -1
echo "DENO_DIR=${DENO_DIR}"
state before
touch /tmp/marker
deno run -A --config /viva/repository/deno.jsonc /probe/one.js 2>&1 | grep "^Merge"
state after
echo "package dirs touched $(find node_modules/.deno -maxdepth 1 -newer /tmp/marker | wc -l) · top-level links touched $(find node_modules -maxdepth 2 -newer /tmp/marker -not -path 'node_modules/.deno/*' | wc -l)"
echo "deno dir files touched $(find ${DENO_DIR:-/deno-dir} -newer /tmp/marker -type f | wc -l)"
find ${DENO_DIR:-/deno-dir} -newer /tmp/marker -type f | sed -E 's#^(/[^/]+/[^/]+/[^/]+).*#\1#' | sort | uniq -c | sort -rn | head -6
