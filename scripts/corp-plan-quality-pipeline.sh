#!/usr/bin/env bash
# Run exactly one offline audit phase under the shared lock.
set -euo pipefail

if (( $# < 2 || $# > 4 )); then
  echo "usage: bash scripts/corp-plan-quality-pipeline.sh PHASE PRIVATE_DIR [BUNDLE] [WORKERS]" >&2
  exit 64
fi
stage=$1
d=$(realpath -m "$2")
bundle=${3:-}
workers=${4:-1}
if [[ "$d" == "$PWD" || "$d" == "$PWD/"* ]]; then
  echo "Audit seals must stay outside the repository." >&2
  exit 64
fi
umask 077
mkdir -p "$d"
exec 8>"$d/run.lock"
flock -n 8 || { echo "Another audit phase holds the shared lock." >&2; exit 75; }

python_run() { python3 -B "scripts/corp-plan-quality-$1.py" "${@:2}"; }
bind_selection() {
  local source=$1 dest=$2 working
  working=$(mktemp "$d/selection.XXXXXXXX")
  # This temp file contains only a selection recipe, not native engine state.
  if ! python_run "$source" "$d" broad >"$working"; then
    rm -f "$working"
    return 1
  fi
  if [[ -e "$dest" ]]; then
    cmp "$working" "$dest"
    rm -f "$working"
  else
    mv -n "$working" "$dest"
  fi
}
check_bundle() {
  local kind=$1 actual expected
  [[ -r "$bundle" ]] || { echo "A readable frozen worker bundle is required." >&2; return 1; }
  expected=$(python3 -c 'import json,sys; print(json.load(open("docs/runbooks/corp-plan-quality-manifest.json"))["workersSha256"][sys.argv[1]])' "$kind")
  actual=$(sha256sum "$bundle" | cut -d" " -f1)
  [[ "$expected" == "$actual" ]] || { echo "Worker bundle hash does not match the public manifest." >&2; return 1; }
}

case "$stage" in
  pilot) check_bundle pilot; python_run run pilot "$d" "$bundle" 1 ;;
  benchmark) check_bundle broad; python_run benchmark "$d" "$bundle" ;;
  broad) check_bundle broad; python_run run broad "$d" "$bundle" "$workers" ;;
  deep)
    check_bundle independentDeep
    bind_selection sample "$d/selected-private.json"
    python_run deep "$d" "$bundle" "$d/selected-private.json"
    ;;
  counterproof) check_bundle boundCounterproof; python_run counterproof "$d" "$bundle" "$workers" ;;
  supplement)
    check_bundle independentDeep
    bind_selection sample "$d/selected-private.json"
    bind_selection supplement "$d/supplement-private.json"
    python_run deep "$d" "$bundle" "$d/supplement-private.json" supplement-auto
    ;;
  evidence)
    bind_selection sample "$d/selected-private.json"
    bind_selection supplement "$d/supplement-private.json"
    python_run evidence "$d"
    ;;
  *) echo "Unknown audit phase: $stage" >&2; exit 64 ;;
esac
