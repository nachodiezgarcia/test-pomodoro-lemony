#!/usr/bin/env bash
# Lemony — hook helper: run a command apart from the hook that starts it.
#
# Claude Code kills a SessionEnd hook about 1.5 s after it starts, and a `nohup … &`
# child dies with it (measured on 2.1.329, a VS Code terminal closed by its trash
# icon included); a child in a session of its own (`setsid`) outlives it. macOS has
# no `setsid` binary, so perl's POSIX::setsid stands in.
#
# Contract (sourced, then called):
#   detach <cmd> [args…]
#     Start <cmd> detached, stdin/stdout/stderr to /dev/null. Returns 1 when
#     neither `setsid` nor `perl` exists (nothing was started), else 0.
#   detach_after <seconds> <pid-file> <cmd> [args…]
#     The same, after a sleep of <seconds>; the sleeping process's pid goes into
#     <pid-file> so a later hook can stop it; its command line holds `sleep` until
#     the sleep ends. Returns 1 when neither `perl` nor `setsid` exists.

detach() {
  if command -v setsid >/dev/null 2>&1; then
    ( setsid "$@" </dev/null >/dev/null 2>&1 & )
  elif command -v perl >/dev/null 2>&1; then
    ( perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV or exit 127' "$@" </dev/null >/dev/null 2>&1 & )
  else
    return 1
  fi
}

detach_after() {
  local seconds="$1" pid_file="$2"
  shift 2
  if command -v perl >/dev/null 2>&1; then
    (
      perl -MPOSIX -e 'POSIX::setsid(); sleep shift @ARGV; exec @ARGV or exit 127' \
        "$seconds" "$@" </dev/null >/dev/null 2>&1 &
      printf '%s\n' "$!" > "$pid_file"
    )
  elif command -v setsid >/dev/null 2>&1; then
    (
      setsid sh -c 'sleep "$0" && exec "$@"' "$seconds" "$@" </dev/null >/dev/null 2>&1 &
      printf '%s\n' "$!" > "$pid_file"
    )
  else
    return 1
  fi
}
