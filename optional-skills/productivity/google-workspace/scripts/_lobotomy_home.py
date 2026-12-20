"""Resolve LOBOTOMY_HOME for standalone skill scripts.

Skill scripts may run outside the Lobotomy Labs process (e.g. system Python,
nix env, CI) where ``lobotomy_constants`` is not importable.  This module
provides the same ``get_lobotomy_home()`` and ``display_lobotomy_home()``
contracts as ``lobotomy_constants`` without requiring it on ``sys.path``.

When ``lobotomy_constants`` IS available it is used directly so that any
future enhancements (profile resolution, Docker detection, etc.) are
picked up automatically.  The fallback path replicates the core logic
from ``lobotomy_constants.py`` using only the stdlib.

All scripts under ``google-workspace/scripts/`` should import from here
instead of duplicating the ``LOBOTOMY_HOME = Path(os.getenv(...))`` pattern.
"""

from __future__ import annotations

import os
from pathlib import Path

try:
    from lobotomy_constants import display_lobotomy_home
    from lobotomy_constants import get_lobotomy_home
except (ModuleNotFoundError, ImportError):

    def get_lobotomy_home() -> Path:
        """Return the Lobotomy Labs home directory (default: ~/.lobotomy).

        Mirrors ``lobotomy_constants.get_lobotomy_home()``."""
        val = os.environ.get("LOBOTOMY_HOME", "").strip()
        return Path(val) if val else Path.home() / ".lobotomy"

    def display_lobotomy_home() -> str:
        """Return a user-friendly ``~/``-shortened display string.

        Mirrors ``lobotomy_constants.display_lobotomy_home()``."""
        home = get_lobotomy_home()
        try:
            return "~/" + home.relative_to(Path.home()).as_posix()
        except ValueError:
            return str(home)
