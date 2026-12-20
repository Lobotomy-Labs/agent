#!/bin/sh
# shellcheck shell=sh
# /opt/lobotomy/bin/lobotomy — `docker exec` privilege-drop shim.
#
# Background
# ----------
# The s6 image runs the supervised gateway/main process as the unprivileged
# `lobotomy` user (UID 10000). When an operator runs `docker exec <c> lobotomy ...`
# the default UID is root (0), and any file the command writes under
# $LOBOTOMY_HOME — auth.json, .env, config.yaml — ends up root-owned and
# unreadable to the supervised gateway. The most common manifestation: the
# user runs `docker exec <c> lobotomy login`, this writes
# /opt/data/auth.json as root:root mode 0600, and from then on the gateway
# returns "Provider authentication failed: Lobotomy Labs is not logged into Nous
# Portal" on every incoming message — even though `docker exec <c> lobotomy
# chat -q ping` (also running as root) succeeds because root happens to be
# able to read its own root-owned file. See systematic-debugging skill
# notes attached to this fix.
#
# Fix
# ---
# This shim sits at /opt/lobotomy/bin/lobotomy and is placed earliest on PATH.
# When invoked as root, it drops to the lobotomy user (via s6-setuidgid)
# before exec'ing the real venv binary, so anything that writes under
# $LOBOTOMY_HOME is uid-aligned with the supervised processes. When invoked
# as any non-root UID — including the supervised processes themselves,
# `docker exec --user lobotomy`, kanban subagents, etc. — it short-circuits
# straight to the venv binary with no privilege change. Net: one extra
# fork on the docker-exec-as-root path, zero behavioral change on every
# other path.
#
# Recursion safety: the shim exec's the venv binary by *absolute path*
# (/opt/lobotomy/.venv/bin/lobotomy), so the second hop cannot re-enter this
# shim regardless of PATH state. No sentinel env var needed.
#
# Opt-out: set LOBOTOMY_DOCKER_EXEC_AS_ROOT=1 (1/true/yes, case-insensitive)
# to keep running as root. Reserved for diagnostic sessions where the
# operator deliberately wants root semantics — e.g. inspecting root-only
# state via the lobotomy CLI. Default is to drop.

set -e

REAL=/opt/lobotomy/.venv/bin/lobotomy

# Defensive: if the venv binary is missing (corrupted image, partial
# install), fail loudly rather than silently masking it.
if [ ! -x "$REAL" ]; then
    echo "lobotomy-shim: $REAL not found or not executable" >&2
    exit 127
fi

# PATH for the lobotomy CLI: the caller's PATH plus the lobotomy user's
# ~/.local/bin (profile aliases, pip --user, uv tool) after the venv bin. That
# directory is on the lobotomy-writable volume, so it is never handed to a
# process that keeps root.
lobotomy_path=":${PATH:-/opt/lobotomy/bin:/opt/lobotomy/.venv/bin:/usr/local/bin:/usr/bin:/bin}:"
case "$lobotomy_path" in
    *:/opt/data/.local/bin:*) ;;
    *:/opt/lobotomy/.venv/bin:*)
        lobotomy_path="${lobotomy_path%%:/opt/lobotomy/.venv/bin:*}:/opt/lobotomy/.venv/bin:/opt/data/.local/bin:${lobotomy_path#*:/opt/lobotomy/.venv/bin:}" ;;
    *) lobotomy_path=":/opt/data/.local/bin$lobotomy_path" ;;
esac
lobotomy_path="${lobotomy_path#:}"
lobotomy_path="${lobotomy_path%:}"

# Already non-root? Just exec the real binary. This is the hot path for
# supervised processes (uid 10000) and for `docker exec --user lobotomy`.
# id by absolute path: this branch decides whether the drop below happens.
if [ "$(/usr/bin/id -u)" != "0" ]; then
    # A supervised gateway's run script already set its PATH (an extra_env PATH as given).
    if [ -z "${LOBOTOMY_S6_SUPERVISED_CHILD:-}" ]; then
        PATH="$lobotomy_path"
        export PATH
    fi
    exec "$REAL" "$@"
fi

# Root, with opt-out set? Honor it.
case "${LOBOTOMY_DOCKER_EXEC_AS_ROOT:-}" in
    1|true|TRUE|True|yes|YES|Yes)
        exec "$REAL" "$@"
        ;;
esac

# Root, no opt-out. Drop to the lobotomy user.
#
# s6-setuidgid lives under /command/ which is NOT on `docker exec`'s PATH
# (s6-overlay only puts /command/ on PATH for supervision-tree children).
# Reference it by absolute path so the drop is robust against PATH
# manipulation.
S6_SUID=/command/s6-setuidgid
if [ ! -x "$S6_SUID" ]; then
    # Non-s6 image (someone stripped s6-overlay, or a hand-built variant).
    # Fail loud rather than silently re-execing as root and leaking the
    # bug this shim exists to prevent.
    echo "lobotomy-shim: $S6_SUID not found; refusing to silently run as root." >&2
    echo "lobotomy-shim: re-run with --user lobotomy or set LOBOTOMY_DOCKER_EXEC_AS_ROOT=1." >&2
    exit 126
fi

# Reset HOME to the lobotomy user's home before dropping privileges. Without
# this, $HOME stays /root and any library that resolves paths off $HOME
# (XDG caches, lockfiles, .config writes) will try to write to /root and
# fail with EACCES. Mirrors main-wrapper.sh.
export HOME=/opt/data

exec "$S6_SUID" lobotomy /usr/bin/env PATH="$lobotomy_path" "$REAL" "$@"
