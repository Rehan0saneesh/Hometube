#!/usr/bin/env bash
# Deploy the Hometube code in this folder to a separate live folder, then restart it.
# Useful when you edit in one checkout and run the service from another.
# Set the live folder with HOMETUBE_LIVE (default /srv/hometube).
#
#   ./deploy.sh              show what changed, ask, back up, copy, restart, check
#   ./deploy.sh -y           same, without asking
#   ./deploy.sh --rollback   put back the files from the last deploy's backup
#
# Copies code only: server.py, the docs, start.sh, the unit file and static/.
# The database, media and the server's data folder are never touched, and
# nothing is deleted from the live folder.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="${HOMETUBE_LIVE:-/srv/hometube}"
BACKUPS="${HOMETUBE_BACKUPS:-$HOME/hometube-deploy-backups}"
SERVICE=hometube
CHECK_URL="http://127.0.0.1:${PORT:-8080}/"
TOP_FILES=(server.py start.sh hometube.service README.md SECURITY.md)

say()  { printf '\033[1m%s\033[0m\n' "$*"; }
fail() { printf '\033[31merror:\033[0m %s\n' "$*" >&2; exit 1; }

[[ $EUID -ne 0 ]] || fail "run this as your normal user, not with sudo (it asks for sudo only to restart the service)"
[[ -d "$DEST" && -w "$DEST" ]] || fail "live folder $DEST is missing or not writable (set HOMETUBE_LIVE to your live folder)"
[[ "$SRC" != "$(cd "$DEST" && pwd)" ]] || fail "this script is inside the live folder; run it from the dev copy"

restart_and_check() {
  say "Restarting $SERVICE…"
  sudo systemctl restart "$SERVICE"
  for _ in $(seq 1 20); do
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "$CHECK_URL" || true)
    [[ "$code" == 200 ]] && { say "Live and answering (HTTP 200)."; return 0; }
    sleep 0.5
  done
  systemctl --no-pager --lines=20 status "$SERVICE" || true
  return 1
}

# ---------- rollback ----------
if [[ "${1:-}" == "--rollback" ]]; then
  last=$(ls -1d "$BACKUPS"/*/ 2>/dev/null | sort | tail -n 1 || true)
  [[ -n "$last" ]] || fail "no backups in $BACKUPS"
  say "Restoring from $last"
  (cd "$last" && find . -type f ! -name .added -print0) | while IFS= read -r -d '' f; do
    mkdir -p "$DEST/$(dirname "$f")"; cp -p "$last/$f" "$DEST/$f"; echo "  restored ${f#./}"
  done
  # files the deploy added (they did not exist before) are listed in ADDED
  if [[ -f "$last/.added" ]]; then
    while IFS= read -r f; do [[ -n "$f" ]] && rm -f -- "$DEST/$f" && echo "  removed  $f"; done < "$last/.added"
  fi
  restart_and_check || fail "the service did not come back after rollback; see the status above"
  exit 0
fi

# ---------- pre-flight checks on the code being deployed ----------
say "Checking the code…"
python3 -c "import ast,sys; ast.parse(open(sys.argv[1]).read(), sys.argv[1])" "$SRC/server.py" \
  || fail "server.py has a syntax error"
if command -v node >/dev/null; then
  for js in "$SRC"/static/*.js; do node --check "$js" || fail "$(basename "$js") has a syntax error"; done
fi
[[ -f "$SRC/static/index.html" ]] || fail "static/index.html is missing"

# ---------- work out what changes ----------
mapfile -t CANDIDATES < <(
  cd "$SRC"
  for f in "${TOP_FILES[@]}"; do [[ -f "$f" ]] && echo "$f"; done
  find static -type f ! -path '*/__pycache__/*' ! -name '*.pyc' | sort
)
CHANGED=(); ADDED=()
for f in "${CANDIDATES[@]}"; do
  if [[ ! -e "$DEST/$f" ]]; then ADDED+=("$f")
  elif ! cmp -s "$SRC/$f" "$DEST/$f"; then CHANGED+=("$f"); fi
done
if (( ${#CHANGED[@]} + ${#ADDED[@]} == 0 )); then say "Live copy is already up to date. Nothing to do."; exit 0; fi

say "From: $SRC"
say "To:   $DEST"
for f in "${CHANGED[@]}"; do echo "  update  $f"; done
for f in "${ADDED[@]}";   do echo "  new     $f"; done

if [[ "${1:-}" != "-y" ]]; then
  read -r -p "Deploy these and restart $SERVICE? [y/N] " ans
  [[ "$ans" =~ ^[Yy]$ ]] || { echo "Cancelled. Nothing was changed."; exit 1; }
fi

# ---------- back up what will be overwritten ----------
stamp=$(date +%Y%m%d-%H%M%S)
bk="$BACKUPS/$stamp"
mkdir -p "$bk"; chmod 700 "$BACKUPS" "$bk"
for f in "${CHANGED[@]}"; do mkdir -p "$bk/$(dirname "$f")"; cp -p "$DEST/$f" "$bk/$f"; done
printf '%s\n' "${ADDED[@]}" > "$bk/.added"
say "Backed up the old files to $bk"

# ---------- copy ----------
for f in "${CHANGED[@]}" "${ADDED[@]}"; do
  mkdir -p "$DEST/$(dirname "$f")"
  cp "$SRC/$f" "$DEST/$f"
done
chmod +x "$DEST/start.sh" 2>/dev/null || true
say "Copied $(( ${#CHANGED[@]} + ${#ADDED[@]} )) file(s)."

if restart_and_check; then
  echo "Done. Reload Hometube on your devices to pick up the new files."
  echo "If something looks wrong:  $0 --rollback"
else
  fail "the server is not answering after the restart. Undo with:  $0 --rollback"
fi
