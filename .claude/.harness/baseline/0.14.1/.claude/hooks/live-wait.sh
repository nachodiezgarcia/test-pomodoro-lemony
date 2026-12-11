#!/usr/bin/env bash
# Lemony — Claude Code Stop / PreToolUse / PermissionRequest / UserPromptSubmit /
# PostToolUse hook: the live-wait timer.
#
# A live session that waits for its human puts `harness:waits:owner` on the task's
# issue once the wait passes `waits.live_after_minutes` (15 by default), and takes it
# off when the human answers, with no model call. The timer starts when a turn ends
# with no background work running but shell commands (`Stop`), when a question dialog opens
# (`PreToolUse` of `AskUserQuestion`) or when a permission is asked
# (`PermissionRequest`); it stops when the human writes (`UserPromptSubmit`, except a
# background task's `<task-notification>`), answers the dialog or allows a call
# (`PostToolUse`, or `PostToolUseFailure` when the allowed call fails). Only a session that holds a task (the pointer's `holds_task`) runs
# one. Its state is `.lemony/waits/<session-id>` (task and token); a process detached
# at the start sleeps out the threshold and runs `lemony waits-mark fire`, which marks
# the task only if that file still holds its token. `session-close.sh` reads the same
# file at the session's end. Always exits 0, silent: a hint never blocks a session.

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

warn() { printf '[live-wait] %s\n' "$*" >&2; }

if [ -t 0 ]; then
  PAYLOAD=""
else
  PAYLOAD="$(cat 2>/dev/null || true)"
fi
[ -n "$PAYLOAD" ] || exit 0

PROJECT_ROOT="$(pwd)"
# shellcheck source=lib/project-root.sh
if [ -f "$SCRIPT_DIR/lib/project-root.sh" ] && [ -r "$SCRIPT_DIR/lib/project-root.sh" ]; then
  source "$SCRIPT_DIR/lib/project-root.sh"
  project_root
fi
REPO_ROOT="$PROJECT_ROOT"
WAITS_DIR="$REPO_ROOT/.lemony/waits"

EVENT="$(printf '%s' "$PAYLOAD" | grep -o '"hook_event_name"[[:space:]]*:[[:space:]]*"[A-Za-z]*"' | head -1 | sed 's/.*"\([A-Za-z]*\)"$/\1/')"

# The stop events fire on every tool call: with no timer state at all, leave at once.
case "$EVENT" in
  UserPromptSubmit | PostToolUse | PostToolUseFailure)
    [ -d "$WAITS_DIR" ] || exit 0
    [ -n "$(ls -A "$WAITS_DIR" 2>/dev/null)" ] || exit 0
    ;;
  Stop | PreToolUse | PermissionRequest) ;;
  *) exit 0 ;;
esac

command -v jq >/dev/null 2>&1 || exit 0

SESSION_ID="$(printf '%s' "$PAYLOAD" | jq -r '.session_id // empty' 2>/dev/null)"
# The id names a file: nothing that could leave the folder.
case "$SESSION_ID" in
  '' | *[!A-Za-z0-9_-]*) exit 0 ;;
esac
STATE="$WAITS_DIR/$SESSION_ID"
MARKER="$STATE.labelled"
PID_FILE="$STATE.pid"
LF_CLI="$REPO_ROOT/.claude/hooks/lib/lemony.sh"

HAVE_DETACH=0
# shellcheck source=lib/detach.sh
if [ -f "$SCRIPT_DIR/lib/detach.sh" ] && [ -r "$SCRIPT_DIR/lib/detach.sh" ]; then
  source "$SCRIPT_DIR/lib/detach.sh"
  HAVE_DETACH=1
fi

# Stop this session's timer while it still sleeps. Once the sleeper has become
# `waits-mark fire` it is left to finish: killing it would leave its `gh` child
# running, and `fire` re-reads the state after its edit and takes the mark back off.
# The command line is checked too, since a pid can be reused.
stop_sleeper() {
  local pid
  [ -f "$PID_FILE" ] || return 0
  pid="$(cat "$PID_FILE" 2>/dev/null)"
  rm -f "$PID_FILE"
  case "$pid" in '' | *[!0-9]*) return 0 ;; esac
  case "$(ps -p "$pid" -o command= 2>/dev/null)" in
    *sleep*waits-mark*"$SESSION_ID"*) kill "$pid" 2>/dev/null ;;
  esac
}

# The human answered: the state and the sleeper go, and a mark the timer set comes off.
end_wait() {
  local task
  rm -f "$STATE"
  stop_sleeper
  [ -f "$MARKER" ] || return 0
  task="$(tr -dc '0-9' < "$MARKER" 2>/dev/null)"
  rm -f "$MARKER"
  [ -n "$task" ] && [ -x "$LF_CLI" ] && [ "$HAVE_DETACH" -eq 1 ] || return 0
  ( cd "$REPO_ROOT" && detach "$LF_CLI" waits-mark clear --role=owner --task-id="$task" ) ||
    warn "harness:waits:owner was not taken off #$task (no \`setsid\` or \`perl\` to run it apart)."
}

# The call a wait opened in the middle of a turn waits on: a question dialog is one
# at a time, so its tool's name; a permission, the tool's name and input, which
# `PermissionRequest` and the allowed call's `PostToolUse` carry alike (the request
# has no `tool_use_id`). A parallel sub-agent's calls end meanwhile and must not
# stop the wait.
call_key() {
  local tool
  tool="$(printf '%s' "$PAYLOAD" | jq -r '.tool_name // empty' 2>/dev/null)"
  if [ "$tool" = "AskUserQuestion" ]; then
    printf 'AskUserQuestion'
  else
    printf '%s' "$PAYLOAD" | jq -c -S '[.tool_name, .tool_input]' 2>/dev/null | cksum | awk '{ print $1 }'
  fi
}

state_value() {
  sed -n "s/^$1=//p" "$STATE" 2>/dev/null | head -1
}

# ── Stop: the human answered ──────────────────────────────────────────────
case "$EVENT" in
  UserPromptSubmit)
    PROMPT="$(printf '%s' "$PAYLOAD" | jq -r '.prompt // empty' 2>/dev/null)"
    # A background task's end arrives as a prompt; nobody answered.
    case "$PROMPT" in '<task-notification>'*) exit 0 ;; esac
    [ -e "$STATE" ] || [ -e "$MARKER" ] || exit 0
    end_wait
    exit 0
    ;;
  PostToolUse | PostToolUseFailure)
    [ -e "$STATE" ] || exit 0
    WAITS_ON="$(state_value call)"
    # A wait that opened at a turn's end ends only when the human writes: the calls
    # of a turn a background task's end opened are not an answer. One that waits on
    # a call ends with that call only.
    [ -n "$WAITS_ON" ] && [ "$WAITS_ON" = "$(call_key)" ] || exit 0
    end_wait
    exit 0
    ;;
esac

# ── Start: the session waits for its human ─────────────────────────────────
CALL=""
if [ "$EVENT" = "PreToolUse" ] || [ "$EVENT" = "PermissionRequest" ]; then
  if [ "$EVENT" = "PreToolUse" ]; then
    TOOL="$(printf '%s' "$PAYLOAD" | jq -r '.tool_name // empty' 2>/dev/null)"
    [ "$TOOL" = "AskUserQuestion" ] || exit 0
  fi
  CALL="$(call_key)"
  if [ -e "$STATE" ]; then
    if [ -n "$(state_value call)" ]; then
      # The call the wait was on never ran (refused): the human was there, and a
      # new wait starts on this call.
      end_wait
    else
      # The human has been away since the turn ended (this call comes in a turn a
      # background task opened): the wait keeps its start and now ends with this call.
      # Written aside and moved in, so `fire` never reads a half-written state.
      KEPT="$(sed "s/^call=.*/call=$CALL/" "$STATE" 2>/dev/null)" &&
        printf '%s\n' "$KEPT" > "$STATE.new" && mv -f "$STATE.new" "$STATE"
      exit 0
    fi
  fi
else
  # Stop. A turn that ends with background work running (a sub-agent, or any kind
  # this hook does not know) waits for that work, not the human: its end brings the
  # agent back. A shell command does not count: a dev server or a watcher never
  # ends, and would turn the timer off for the whole session.
  RUNNING="$(printf '%s' "$PAYLOAD" | jq -r '[.background_tasks[]? | select(.status == "running" and .type != "shell")] | length' 2>/dev/null)"
  [ "${RUNNING:-0}" = "0" ] || exit 0
  # A wait still open on a call when the turn ends was answered without a trace (a
  # permission refused, after which the turn went on): the human was there, and the
  # wait starts again from this turn's end.
  if [ -e "$STATE" ] && [ -n "$(state_value call)" ]; then
    end_wait
  fi
fi
# The first start of a wait counts: a dialog opened after the turn's end does not
# restart it.
[ -e "$STATE" ] && exit 0

EMAIL="$(git -C "$REPO_ROOT" config user.email 2>/dev/null || true)"
USER_SLUG="${EMAIL%%@*}"
case "$USER_SLUG" in '' | */* | *'\'* | *..*) exit 0 ;; esac
POINTER="$REPO_ROOT/.claude/state/current-$USER_SLUG.md"
[ -f "$POINTER" ] || exit 0
HOLD="$(awk '
  /^---/ { block++; next }
  block == 1 {
    n = index($0, ":")
    if (n > 0) {
      key = substr($0, 1, n - 1)
      gsub(/[[:space:]]/, "", key)
      if (key == "holds_task") {
        value = substr($0, n + 1)
        gsub(/[[:space:]"]/, "", value)
        print value
        exit
      }
    }
  }
' "$POINTER" 2>/dev/null)"
case "$HOLD" in '' | *[!0-9]*) exit 0 ;; esac

[ -x "$LF_CLI" ] || exit 0
[ "$HAVE_DETACH" -eq 1 ] || exit 0

# `waits.live_after_minutes` from harness.config.yml (awk, node-free): the block
# opens at its column-0 key; the key is its child. Anything else → the default.
DEFAULT_LIVE_AFTER_MINUTES=15
MINUTES="$(awk '
  /^[^[:space:]]/ {
    line = $0; sub(/#.*$/, "", line); sub(/[[:space:]]+$/, "", line)
    in_waits = (line == "waits:") ? 1 : 0
    next
  }
  in_waits == 1 && /^[[:space:]]+live_after_minutes[[:space:]]*:/ {
    value = $0; sub(/#.*$/, "", value); sub(/^[^:]*:[[:space:]]*/, "", value)
    gsub(/[[:space:]"\047]/, "", value)
    print value
    exit
  }
' "$REPO_ROOT/harness.config.yml" 2>/dev/null)"
# A week at most (the schema's bound too): perl's `sleep` keeps 32 bits, and a
# larger value would wrap to a short wait.
case "$MINUTES" in
  '' | 0* | *[!0-9]* | ??????*) MINUTES="$DEFAULT_LIVE_AFTER_MINUTES" ;;
esac
MAX_LIVE_AFTER_MINUTES=10080
[ "$MINUTES" -le "$MAX_LIVE_AFTER_MINUTES" ] || MINUTES="$DEFAULT_LIVE_AFTER_MINUTES"

TOKEN="$(date -u +%s)-$$"
mkdir -p "$WAITS_DIR" 2>/dev/null || exit 0
printf 'task=%s\ntoken=%s\ncall=%s\n' "$HOLD" "$TOKEN" "$CALL" > "$STATE" 2>/dev/null || exit 0
( cd "$REPO_ROOT" && detach_after "$((MINUTES * 60))" "$PID_FILE" \
  "$LF_CLI" waits-mark fire --session-id="$SESSION_ID" --token="$TOKEN" ) ||
  { rm -f "$STATE"; warn "the live-wait timer did not start (no \`perl\` or \`setsid\` to sleep apart)."; }
exit 0
