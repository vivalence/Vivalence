#!/bin/zsh
# clone boot: a landing first boots on his cloned data, on free ports, and ends clean.
# usage: clone-boot.sh <scratch dir> [<staged package dir> <registry package name>]
#   clone-boot.sh /tmp/x                       his data, his registry as it stands
#   clone-boot.sh /tmp/x /tmp/land education   his data, the staged package swapped in
# prints: pruned · migrated · dormant · fault lines of the boot. Nothing of his is written.
# The clone runs from its own folder: the repo's .env sets VIVA_INSTANCE_MOUNT over the env.
set -e
scratch=${1:?a fresh scratch directory}
staged=$2
package=$3
repo=/Users/finn/vivalence/code/vivalence
instance=${CLONE_INSTANCE:-localhost}
ports=(${CLONE_RUNTIME_PORT:-3601} ${CLONE_ANIMA_PORT:-3602} ${CLONE_NLP_PORT:-3603})
for port in $ports; do
  lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null && { print -u2 "port $port is taken"; exit 1 }
done
home=$scratch/home
rm -rf $scratch
mkdir -p $home/.viva
for entry in ~/.viva/*; do
  [[ ${entry:t} == (bak|logs|sessions|locks) ]] || cp -cR $entry $home/.viva/
done
sed -i '' "s|$HOME/.viva/|$home/.viva/|g" $home/.viva/instances.json
[[ -n $staged ]] && rsync -a --delete --exclude .git --exclude .jj $staged/ $home/.viva/registry/$package/
env=$home/.viva/instances/$instance/.env
sed -i '' \
  -e "s|^VIVA_RUNTIME_ORIGIN=.*|VIVA_RUNTIME_ORIGIN=http://localhost:$ports[1]|" \
  -e "s|^VIVA_CLIENT_ANIMA_ORIGIN=.*|VIVA_CLIENT_ANIMA_ORIGIN=http://localhost:$ports[2]|" \
  -e "s|^VIVA_SERVICE_NLP_PORT=.*|VIVA_SERVICE_NLP_PORT=\"$ports[3]\"|" $env
cd $home
export HOME=$home VIVA_REPOSITORY_MOUNT=$repo VIVA_PROCESS_ID=$$ VIVA_LEDGER_MOUNT=$home/.viva
export VIVA_INSTANCE_MOUNT=$home/.viva/instances/$instance
mount=$(viva instance/use < /dev/null 2>&1 | grep -E "^mount" | awk '{print $2}')
[[ $mount == $VIVA_INSTANCE_MOUNT ]] || { print -u2 "the clone resolves to $mount"; exit 1 }
(timeout ${CLONE_SECONDS:-180} viva instance/up > $scratch/boot.log 2>&1 &)
for second in {1..170}; do
  grep -q "r/runtime  │  RUNNING" $scratch/boot.log && break
  sleep 1
done
grep -iE "pruned|migrat|dormant|fault|error" $scratch/boot.log | grep -v Download | cut -c1-160 || true
grep -q "r/runtime  │  RUNNING" $scratch/boot.log && print "runtime RUNNING on :$ports[1]" || print "runtime never reached RUNNING"
pkill -f "$home" || true
sleep 3
for port in $ports; do
  for pid in $(lsof -nP -t -iTCP:$port -sTCP:LISTEN); do kill $pid; done
done
print "log: $scratch/boot.log"
