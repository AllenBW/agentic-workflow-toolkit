#!/usr/bin/env bash
# readback installer: Agentic Workflow Toolkit
#   bash readback/install.sh              wire the two hooks and link the audit skill
#   bash readback/install.sh --uninstall  take both out again
# Idempotent and local-only, like shift: everything runs from this clone by absolute path,
# so re-run this after moving the repo.
set -euo pipefail

MODE="${1:-install}"
case "$MODE" in install|--uninstall) ;; *) echo "Usage: bash readback/install.sh [--uninstall]" >&2; exit 1 ;; esac
command -v node >/dev/null 2>&1 || { echo "Error: readback needs Node on your PATH." >&2; exit 1; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
[ -f "$HERE/hooks/readback-prompt.cjs" ] || { echo "Error: run this from a clone of the toolkit: bash readback/install.sh" >&2; exit 1; }

CONFIG="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
DEST="$CONFIG/settings.json"
SKILL="$CONFIG/skills/readback-audit"
mkdir -p "$CONFIG/skills"
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

# Merge into a temp file first, so a failed merge never touches your settings.
ACTION="$(node -e '
  const fs = require("node:fs");
  const [lib, dest, hooksDir, tmp, mode] = process.argv.slice(1);
  const { mergeHooks, removeHooks } = require(lib);
  let settings = {};
  if (fs.existsSync(dest)) {
    const raw = fs.readFileSync(dest, "utf8").trim();
    if (raw) {
      try { settings = JSON.parse(raw); }
      catch { console.error("Error: " + dest + " is not valid JSON; fix or move it, then re-run."); process.exit(2); }
    }
  }
  const r = mode === "--uninstall" ? removeHooks(settings) : mergeHooks(settings, hooksDir);
  fs.writeFileSync(tmp, JSON.stringify(r.settings, null, 2) + "\n");
  process.stdout.write(r.action);
' "$HERE/lib/install.cjs" "$DEST" "$HERE/hooks" "$TMP" "$MODE")"

if [ "$ACTION" = "unchanged" ]; then
  echo "Hooks: nothing to change in $DEST"
else
  if [ -f "$DEST" ]; then
    BAK="$DEST.bak-$(date +%Y%m%d-%H%M%S)"
    cp "$DEST" "$BAK"
    echo "Backed up existing settings -> $BAK"
  fi
  cat "$TMP" > "$DEST"
  echo "Hooks: $ACTION in $DEST"
fi

# The skill is a link into a clone of this toolkit. A link to anywhere else, or a real folder,
# is not ours: leave it alone and say so.
TARGET="$(readlink "$SKILL" || true)"
case "$TARGET" in */readback/audit) OURS=1 ;; *) OURS="" ;; esac
if [ ! -L "$SKILL" ] && [ ! -e "$SKILL" ]; then
  [ "$MODE" = "--uninstall" ] || { ln -s "$HERE/audit" "$SKILL"; echo "Skill: /readback-audit -> $HERE/audit"; }
elif [ -z "$OURS" ]; then
  echo "Skill: left $SKILL alone, because something else is there" >&2
elif [ "$MODE" = "--uninstall" ]; then
  rm "$SKILL"; echo "Skill: removed $SKILL"
else
  ln -sfn "$HERE/audit" "$SKILL"; echo "Skill: /readback-audit -> $HERE/audit"
fi
if [ "$MODE" = "--uninstall" ]; then
  echo "Remembered messages stay in ${READBACK_STATE_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/readback}/sessions, and saved audits in $HOME/.local/state/readback/audits, until you delete them."
fi
