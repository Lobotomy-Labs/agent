# shellcheck shell=sh
# Installed as /etc/profile.d/lobotomy.sh. Debian's /etc/profile resets PATH for
# every login shell (`bash -l`, `docker exec <c> bash -l`, ssh, the terminal
# tool's background `bash -lic`), dropping the image's ENV PATH dirs, so bare
# `lobotomy` exits 127 there. Put them back in the ENV PATH order; dirs a login
# PATH already lists keep their position.
__lobotomy_dirs="/opt/lobotomy/.venv/bin /opt/lobotomy/bin"
# The lobotomy user's ~/.local/bin (profile wrappers, pip --user, uv tool) lives on
# the lobotomy-writable data volume: only non-root shells get it, after the venv bin.
[ "$(/usr/bin/id -u)" = 0 ] || __lobotomy_dirs="/opt/data/.local/bin $__lobotomy_dirs"
for __lobotomy_p in $__lobotomy_dirs; do
    case ":$PATH:" in
        *":$__lobotomy_p:"*) ;;
        *) PATH="$__lobotomy_p:$PATH" ;;
    esac
done
unset __lobotomy_p __lobotomy_dirs
export PATH
