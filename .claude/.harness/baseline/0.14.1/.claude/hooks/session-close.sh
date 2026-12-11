#!/usr/bin/env bash
# Lemony — Claude Code SessionEnd hook + `/pause` adaptor.
#
# Fires:
#   • automatically on SessionEnd (no `--manual`) → auto-close path: writes a
#     skeleton `sessions/<user>/<ts>-auto.md`.
#   • from `/pause` with `--manual` → Claude has already written
#     `sessions/<user>/<ts>-<topic>.md`; the hook only emits + updates pointers.
#
# Both paths emit a `session_closed` event and print `git status --porcelain`
# without auto-committing (the user decides what to commit). Both also put the
# `harness:paused` mark on the task's issue: the auto path only when this
# session started or resumed the task (the pointer's `holds_task`) and the end is
# not a `/clear`; `/pause` on the held task, else on the live branch's task. The
# auto path adds `harness:waits:owner` when `live-wait.sh`'s timer for this session
# was running at the end: the session was waiting for its human.

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# shellcheck source=lib/live-branch.sh
if [ -f "$SCRIPT_DIR/lib/live-branch.sh" ] && [ -r "$SCRIPT_DIR/lib/live-branch.sh" ]; then
  source "$SCRIPT_DIR/lib/live-branch.sh"
  LIVE_BRANCH_LIB=1
else
  # A hand-copied or partial install without the helper (`lemony install`
  # copies all of lib/): read HEAD's branch only — a rebase in progress reads
  # as no branch — and say so once instead of failing on every call.
  live_branch() {
    git -C "$1" symbolic-ref --quiet HEAD 2>/dev/null | sed -n 's#^refs/heads/##p'
  }
  LIVE_BRANCH_LIB=0
fi

MANUAL=0
for arg in "$@"; do
  case "$arg" in
    --manual) MANUAL=1 ;;
  esac
done

# The project root, not the session's current directory, which a `cd` moves.
PROJECT_ROOT="$(pwd)"
# shellcheck source=lib/project-root.sh
if [ -f "$SCRIPT_DIR/lib/project-root.sh" ] && [ -r "$SCRIPT_DIR/lib/project-root.sh" ]; then
  source "$SCRIPT_DIR/lib/project-root.sh"
  project_root
fi
REPO_ROOT="$PROJECT_ROOT"
# git and the CLI below run from it too.
cd "$REPO_ROOT" 2>/dev/null || true
INPUT=""
if [ "$MANUAL" -eq 0 ]; then
  # Claude Code pipes a JSON payload on SessionEnd. The hook reads stdin once;
  # if no payload was sent (manual invocation, missing pipe) we proceed with
  # `reason=other`.
  if [ -t 0 ]; then
    INPUT=""
  else
    INPUT="$(cat || true)"
  fi
fi

# ── Resolve the user (filename + envelope `user` derive from git config) ───
EMAIL="$(git config user.email 2>/dev/null || true)"
if [ -z "$EMAIL" ]; then
  # Self-identify so a maintainer reading the log can locate the source
  # without a grep — same treatment as the enforcement hooks.
  echo "session-close (${BASH_SOURCE[0]}): git config user.email is empty — skipping (init.sh would have blocked the session, so this is a defensive guard)." >&2
  exit 0
fi
# `%%@*` strips from the FIRST `@` (parity with status.ts's `email.split('@')[0]`),
# not `%@*` which strips from the last — they diverge only on a malformed multi-`@`
# address, but the pointer filename must match what status.ts reads back.
USER_SLUG="${EMAIL%%@*}"
# The slug becomes a filename — bail on anything path-significant so a crafted
# user.email (`../../x@y`) can't make CURRENT_PATH escape `.claude/state/`.
# Mirrors the readPointer guard in status.ts; fail-open like the empty-email case.
case "$USER_SLUG" in
  '' | */* | *'\'* | *..*)
    echo "session-close (${BASH_SOURCE[0]}): git config user.email derives a path-unsafe slug — skipping." >&2
    exit 0
    ;;
esac

# ── Timestamps ─────────────────────────────────────────────────────────────
NOW_EPOCH="$(date -u +%s)"
NOW_ISO="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

# ── Read current-<user>.md frontmatter ─────────────────────────────────────
# An awk scrape of the leading frontmatter block — works for the shallow
# scalars the harness writes, fails gracefully on anything richer. yq was
# removed harness-wide: jq is the sole hard dependency; awk/grep/git
# (preinstalled) cover the rest.
CURRENT_PATH="$REPO_ROOT/.claude/state/current-$USER_SLUG.md"
SESSION_START_TS=""
read_frontmatter_field() {
  local field="$1"
  awk -v field="$field" '
    /^---/ { block++; next }
    block == 1 {
      n = index($0, ":")
      if (n > 0) {
        key = substr($0, 1, n - 1)
        sub(/^[[:space:]]+|[[:space:]]+$/, "", key)
        if (key == field) {
          value = substr($0, n + 1)
          sub(/^[[:space:]]+|[[:space:]]+$/, "", value)
          gsub(/"/, "", value)
          print value
          exit
        }
      }
    }
  ' "$CURRENT_PATH" 2>/dev/null
}
HOLDS_TASK=""
if [ -f "$CURRENT_PATH" ]; then
  SESSION_START_TS="$(read_frontmatter_field session_start_ts)"
  HOLDS_TASK="$(read_frontmatter_field holds_task)"
fi
# An issue number or nothing: the value goes into a command line below.
case "$HOLDS_TASK" in
  '' | *[!0-9]*) HOLDS_TASK="" ;;
esac

# ── Derive the task context from the live branch ───────────────────────────
# The pointer never carried a real `active_task` / `branch` — nothing in the
# contract wrote them after init, so every auto-close record copied `null` /
# the init-day branch. The branch is the source of truth: the Orchestrator
# works every task on `harness/<id>-<slug>` and closes it out on
# `harness/closeout-<id>`, so the branch names the task. `live_branch` reads
# HEAD, or the rebasing branch while a rebase has HEAD detached; empty
# (→ `(unknown)`, no task) on any other detached HEAD or outside a repo —
# never a stale guess.
TASK_BRANCH="$(live_branch "$REPO_ROOT")"
if [ "$LIVE_BRANCH_LIB" -eq 0 ]; then
  echo "session-close: .claude/hooks/lib/live-branch.sh is missing or unreadable — the task branch was read from HEAD only (a rebase in progress reads as no branch). Run \`lemony repair\` to restore it." >&2
fi
ACTIVE_TASK="$(printf '%s' "$TASK_BRANCH" | sed -n -e 's#^harness/\([0-9][0-9]*\)-..*$#\1#p' -e 's#^harness/closeout-\([0-9][0-9]*\)$#\1#p')"

# Fallback: a session with no recorded start defaults to "started now" so the
# math is well-defined; duration becomes 0 hours, which the schema accepts.
if [ -z "$SESSION_START_TS" ]; then
  SESSION_START_TS="$NOW_ISO"
fi

# Convert SESSION_START_TS to epoch (portable between GNU and BSD date).
iso_to_epoch() {
  local ts="$1"
  # Strip fractional seconds and the trailing Z for BSD `date -j -f`.
  local clean="${ts%%.*}"
  clean="${clean%Z}"
  if date -u -d "@0" +%s >/dev/null 2>&1; then
    date -u -d "$ts" +%s
  else
    date -juf "%Y-%m-%dT%H:%M:%S" "$clean" +%s 2>/dev/null
  fi
}
START_EPOCH="$(iso_to_epoch "$SESSION_START_TS")"
if [ -z "${START_EPOCH:-}" ]; then
  START_EPOCH="$NOW_EPOCH"
fi
DURATION_H="$(awk -v start="$START_EPOCH" -v now="$NOW_EPOCH" 'BEGIN { printf "%.4f", (now - start) / 3600.0 }')"
# Floor at zero — a clock skew between session_start_ts and now must not yield
# a negative duration that fails Zod validation.
if awk -v d="$DURATION_H" 'BEGIN { exit !(d < 0) }'; then
  DURATION_H="0.0000"
fi

# ── Resolve reason + auto_close flag ───────────────────────────────────────
if [ "$MANUAL" -eq 1 ]; then
  REASON="manual"
  AUTO_CLOSE="false"
else
  REASON="$(printf '%s' "$INPUT" \
    | grep -o '"reason"[[:space:]]*:[[:space:]]*"[^"]*"' \
    | head -1 \
    | sed 's/.*"\([^"]*\)"$/\1/')"
  REASON="${REASON:-other}"
  AUTO_CLOSE="true"
fi

# ── The paused mark ───────────────────────────────────────────────────────
# A session that started or resumed a task (`lemony paused-mark take` recorded
# it as `holds_task`) leaves `harness:paused` on its issue when it ends, so GitHub
# shows that nobody is on it, and the hold is dropped. `/clear` sets nothing and
# keeps the hold: the person is still there. `/pause` marks the held task, or the
# live branch's task (`harness/<id>-<slug>` only: a closeout's record branch is
# a task already done). The GitHub write takes 1.3–2.9 s and Claude Code kills this
# hook about 1.5 s in, taking a `nohup` child with it (measured on 2.1.329, also
# for a VS Code terminal closed by its trash icon): the child gets a session of
# its own, and starts before anything slower here can use up the time.
# Fail-open: no detacher or no launcher, and the mark is simply not set.
LF_CLI="$REPO_ROOT/.claude/hooks/lib/lemony.sh"
# shellcheck source=lib/detach.sh
if [ -f "$SCRIPT_DIR/lib/detach.sh" ] && [ -r "$SCRIPT_DIR/lib/detach.sh" ]; then
  source "$SCRIPT_DIR/lib/detach.sh"
else
  detach() { return 1; }
  echo "session-close: .claude/hooks/lib/detach.sh is missing or unreadable — the paused mark and the telemetry send cannot run apart from this hook. Run \`lemony repair\` to restore it." >&2
fi
MARK_TASK=""
if [ "$MANUAL" -eq 1 ]; then
  BRANCH_TASK="$(printf '%s' "$TASK_BRANCH" | sed -n 's#^harness/\([0-9][0-9]*\)-..*$#\1#p')"
  MARK_TASK="${HOLDS_TASK:-$BRANCH_TASK}"
elif [ "$REASON" != "clear" ]; then
  MARK_TASK="$HOLDS_TASK"
fi

# ── The live wait ────────────────────────────────────────────────────────
# `live-wait.sh` keeps a running timer in `.lemony/waits/<session-id>`: present at
# the end, the session was waiting for its human when it ended (a turn ended, a
# question or a permission open), so the mark says so with `harness:waits:owner`.
# `/clear` ends no wait (the person is there): a mark the timer already set comes
# off. Either way the timer is stopped and its files go.
WAITS_FLAG=()
SESSION_ID="$(printf '%s' "$INPUT" \
  | grep -o '"session_id"[[:space:]]*:[[:space:]]*"[A-Za-z0-9_-]*"' \
  | head -1 \
  | sed 's/.*"\([^"]*\)"$/\1/')"
if [ -n "$SESSION_ID" ]; then
  WAIT_STATE="$REPO_ROOT/.lemony/waits/$SESSION_ID"
  # Stop the timer's process. On `/clear` only while it still sleeps: a `fire`
  # already running is left to finish, since it re-reads the state after its edit
  # and takes its mark back off (killed, its `gh` child would land the mark after
  # the clear below). On any other end the mark stays anyway.
  WAIT_PATTERN="*waits-mark*$SESSION_ID*"
  [ "$REASON" = "clear" ] && WAIT_PATTERN="*sleep*waits-mark*$SESSION_ID*"
  if [ -f "$WAIT_STATE.pid" ]; then
    WAIT_PID="$(cat "$WAIT_STATE.pid" 2>/dev/null)"
    case "$WAIT_PID" in
      '' | *[!0-9]*) ;;
      *)
        # shellcheck disable=SC2254 # the pattern is built above on purpose
        case "$(ps -p "$WAIT_PID" -o command= 2>/dev/null)" in
          $WAIT_PATTERN) kill "$WAIT_PID" 2>/dev/null ;;
        esac
        ;;
    esac
  fi
  WAIT_TASK=""
  [ -f "$WAIT_STATE" ] && WAIT_TASK="$(sed -n 's/^task=\([0-9][0-9]*\)$/\1/p' "$WAIT_STATE" 2>/dev/null | head -1)"
  WAIT_LABELLED=""
  [ -f "$WAIT_STATE.labelled" ] && WAIT_LABELLED="$(tr -dc '0-9' < "$WAIT_STATE.labelled" 2>/dev/null)"
  if [ "$REASON" = "clear" ]; then
    if [ -n "$WAIT_LABELLED" ] && [ -x "$LF_CLI" ]; then
      detach "$LF_CLI" waits-mark clear --role=owner --task-id="$WAIT_LABELLED" ||
        echo "session-close: harness:waits:owner was not taken off #$WAIT_LABELLED (no \`setsid\` or \`perl\` to run it apart)." >&2
    fi
  elif [ -n "$MARK_TASK" ] && { [ "$WAIT_TASK" = "$MARK_TASK" ] || [ "$WAIT_LABELLED" = "$MARK_TASK" ]; }; then
    WAITS_FLAG=(--waits=owner)
  fi
  rm -f "$WAIT_STATE" "$WAIT_STATE.labelled" "$WAIT_STATE.pid"
fi

DROP_HOLD=0
if [ -n "$MARK_TASK" ]; then
  # With `--waits`, a CLI older than the catalog (a global install left behind)
  # refuses the flag: the plain `leave` after it still sets the paused mark.
  if [ ${#WAITS_FLAG[@]} -gt 0 ]; then
    LEAVE=(sh -c '"$0" paused-mark leave --task-id="$1" --waits=owner || "$0" paused-mark leave --task-id="$1"' "$LF_CLI" "$MARK_TASK")
  else
    LEAVE=("$LF_CLI" paused-mark leave --task-id="$MARK_TASK")
  fi
  if [ -x "$LF_CLI" ] && detach "${LEAVE[@]}"; then
    DROP_HOLD=1
  else
    echo "session-close: the paused mark was not set on #$MARK_TASK (no \`setsid\` or \`perl\` to run it apart, or the CLI launcher is missing)." >&2
  fi
fi

# ── Emit the event via the CLI (Zod-validates the line) ────────────────────
EMIT_ARGS=(
  emit session_closed
  --session-start-ts="$SESSION_START_TS"
  --session-active-h="$DURATION_H"
  --reason="$REASON"
  --auto-close="$AUTO_CLOSE"
)
# Only a task branch yields an id; a session closed on `main` (or detached)
# emits the envelope without `task_id`, as the schema allows.
if [ -n "$ACTIVE_TASK" ]; then
  EMIT_ARGS+=(--task-id="$ACTIVE_TASK")
fi
# Resolve the CLI via the launcher (local devDependency → global → fail-fast)
# rather than a bare `command -v` on PATH, which an npx install or an fnm Node
# switch leaves empty. Fail open — a missing launcher or a failed emit warns and
# continues; the session must never be blocked by telemetry.
if [ -x "$LF_CLI" ]; then
  "$LF_CLI" "${EMIT_ARGS[@]}" || \
    echo "session-close: \`lemony emit\` failed (continuing — see previous error)." >&2
else
  echo "session-close: CLI launcher missing ($LF_CLI) — skipping event emit. Run \`lemony repair\` to restore it." >&2
fi

# ── Fire-and-forget telemetry send ─────────────────────────────────────────
# Flush the unsent tail of events.jsonl to the ingest Worker. Run apart like the
# paused mark (`detach`), so SessionEnd never waits on the network and the send
# outlives the hook; with no detacher, a `nohup` child, which a session end that
# kills the hook's process group takes with it. The CLI has its own hard
# per-request timeout and never throws — output is discarded and a failure leaves the cursor untouched, so the next run
# (or init.sh catch-up) retries the same bytes. No-op when no endpoint is
# configured. Telemetry must never block or break session exit.
if [ -x "$LF_CLI" ]; then
  detach "$LF_CLI" telemetry send || ( nohup "$LF_CLI" telemetry send >/dev/null 2>&1 & )
fi

# ── Auto-close path: write the session skeleton ───────────────────────────
if [ "$MANUAL" -eq 0 ]; then
  SESSIONS_DIR="$REPO_ROOT/.claude/state/sessions/$USER_SLUG"
  mkdir -p "$SESSIONS_DIR"
  SESSION_FILE="$SESSIONS_DIR/$NOW_ISO-auto.md"
  cat > "$SESSION_FILE" <<EOF
---
session_start_ts: $SESSION_START_TS
session_close_ts: $NOW_ISO
session_active_h: $DURATION_H
active_task: ${ACTIVE_TASK:-null}
branch: ${TASK_BRANCH:-(unknown)}
reason: $REASON
auto_close: true
---

# Session — auto-close ($NOW_ISO)

_Closed by Claude Code's SessionEnd event with no narrative model run._
_If you want a written resume, use \`/pause\` before exiting next time._
EOF
fi

# ── Update current-<user>.md frontmatter pointers ──────────────────────────
# Blank session_start_ts (the next SessionStart re-stamps it) and record the
# close ts. awk in-place rewrite of the frontmatter scalars — mirrors the read
# fallback above and the session_start_ts rewrite in init.sh (no yq).
if [ -f "$CURRENT_PATH" ]; then
  # Rewrite each scalar if present; if a legacy/hand-edited pointer lacks the
  # line, append it just before the closing `---` (parity with the `yq -i` set
  # this replaced — `block == 2` is the frontmatter's closing fence).
  # Write through a mktemp file, not a predictable `$CURRENT_PATH.tmp`: the
  # latter is a known path an attacker could pre-plant as a symlink for the
  # redirect to follow. `mktemp` refuses to reuse an existing path, and `mv`
  # over CURRENT_PATH itself safely replaces a symlink with a regular file.
  if tmp="$(mktemp "$REPO_ROOT/.claude/state/.ptr.XXXXXX")"; then
    awk -v ts="$NOW_ISO" -v drop_hold="$DROP_HOLD" '
      /^---/ {
        block++
        if (block == 2) {
          if (!seen_start) print "session_start_ts: \"\""
          if (!seen_close) print "last_close_ts: " ts
        }
        print
        next
      }
      block == 1 && /^session_start_ts:/ { print "session_start_ts: \"\""; seen_start = 1; next }
      block == 1 && /^last_close_ts:/ { print "last_close_ts: " ts; seen_close = 1; next }
      block == 1 && drop_hold == 1 && /^[[:space:]]*holds_task[[:space:]]*:/ { print "holds_task: \"\""; next }
      { print }
    ' "$CURRENT_PATH" > "$tmp" && mv "$tmp" "$CURRENT_PATH" || rm -f "$tmp"
  fi
fi

# ── Print git status without committing ────────────────────────────────────
echo "git status --porcelain ($NOW_ISO):"
git -C "$REPO_ROOT" status --porcelain 2>/dev/null || true

exit 0
