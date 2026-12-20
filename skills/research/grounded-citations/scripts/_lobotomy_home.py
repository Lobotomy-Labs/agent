"""Resolve LOBOTOMY_HOME for standalone skill scripts.

Skill scripts may run outside the Lobotomy Labs process (system Python, nix env,
CI) where ``lobotomy_constants`` is not importable.  This module provides the
same ``get_lobotomy_home()`` contract without requiring it on ``sys.path``.

When ``lobotomy_constants`` IS available it is used directly so profile
resolution and any future enhancements are picked up automatically.
"""

from __future__ import annotations

import os
from pathlib import Path

try:
    from lobotomy_constants import get_lobotomy_home
except (ModuleNotFoundError, ImportError):

    def get_lobotomy_home() -> Path:
        """Return the Lobotomy Labs home directory (default: ``~/.lobotomy``)."""
        val = os.environ.get("LOBOTOMY_HOME", "").strip()
        return Path(val) if val else Path.home() / ".lobotomy"
