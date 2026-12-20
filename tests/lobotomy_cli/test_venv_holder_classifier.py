"""Cross-platform unit tests for the venv-holder message classifier (#90778)."""

import pytest

from lobotomy_cli.update_cmd import (
    _lobotomy_holder_subcommand,
)

class TestHolderSubcommand:
    @pytest.mark.parametrize(
        ("cmdline", "expected"),
        [
            (r"C:\x\venv\Scripts\python.exe -m lobotomy_cli.main serve --host 127.0.0.1", "serve"),
            (r"C:\x\venv\Scripts\python.exe -m lobotomy_cli.main dashboard", "dashboard"),
            (r"python.exe -m lobotomy_cli.main gateway run", "gateway"),
            # profile selector skipped; its VALUE must not become the subcommand
            (r"python -m lobotomy_cli.main --profile serve gateway run", "gateway"),
            (r"python -m lobotomy_cli.main -p work serve", "serve"),
            # 90778: flags containing subcommand words are not subcommands
            (r"python -m lobotomy_cli.main kanban --preserve-cache", "kanban"),
            # 91869 review: EVERY top-level value flag must be skipped —
            # a flag VALUE equal to a subcommand must not become the label
            (r"python -m lobotomy_cli.main --reasoning high serve", "serve"),
            (r"python -m lobotomy_cli.main -m dashboard serve", "serve"),
            (r"python -m lobotomy_cli.main -t browser,files gateway run", "gateway"),
            (r"python -m lobotomy_cli.main --model=dashboard serve", "serve"),
            # -c consumes ONE value token; later bare tokens are (harmless,
            # unhinted) subcommand candidates — pin that shape honestly
            (r"python -m lobotomy_cli.main -c mysession serve", "serve"),
            (r"C:\bin\lobotomy.exe dashboard", "dashboard"),
            # `dashboard password` sets the sign-in and exits: not a dashboard server
            (r"python.exe -m lobotomy_cli.main dashboard password --password-stdin", "dashboard-password"),
            (r"C:\bin\lobotomy.exe -p work dashboard password", "dashboard-password"),
            (r"C:\bin\lobotomy.exe dashboard --host password", "dashboard"),
            (r"/usr/local/bin/lobotomy serve", "serve"),
            # no lobotomy entry at all
            (r"python -c import time; time.sleep(3)", None),
            # entry but no subcommand
            (r"python -m lobotomy_cli.main", None),
        ],
    )
    def test_parses_subcommand(self, cmdline, expected):
        assert _lobotomy_holder_subcommand(cmdline) == expected

    def test_shlex_joined_store_launcher_bootstrap_is_inventoried(self):
        """launchd ProgramArguments arrive ``shlex.join``ed (single-quoted source); the dashboard
        inventory must still read the subcommand behind the bootstrap."""
        import shlex
        from pathlib import Path

        from lobotomy_cli._launchers import runtime_command

        cmdline = shlex.join(runtime_command(Path("/opt/lobotomy-agent"), ["dashboard"], python="/opt/store/python"))
        assert _lobotomy_holder_subcommand(cmdline) == "dashboard"
