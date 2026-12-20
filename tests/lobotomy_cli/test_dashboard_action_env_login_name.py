"""A dashboard gateway action for its own named profile keeps the launch dashboard login's username.

The named-profile branch of ``_profile_action_environment`` starts from the Tier-1 scrub, which
strips ``LOBOTOMY_DASHBOARD_BASIC_AUTH_USERNAME``. A ``lobotomy -p work dashboard`` (or a pooled
``serve``) restarting its own hand-started gateway passes that env to the child that starts the
replacement, so a name only the launch env held (``password_hash`` in config.yaml) must survive
there, as ``gateway_child_env`` keeps it. Another profile's gateway never gets it.
"""

from __future__ import annotations

from pathlib import Path

import pytest


@pytest.mark.parametrize(("launch", "action", "expected"), [
    ("work", ["-p", "work", "gateway", "restart"], "operator"),
    ("work", ["-p", "work", "gateway", "start"], "operator"),
    (None, ["-p", "work", "gateway", "restart"], None),  # the root dashboard acting for a routed profile
    ("work", ["-p", "work", "skills", "list"], None),  # not a gateway action
])
def test_dashboard_gateway_action_keeps_the_login_name_for_its_own_profile_only(
        tmp_path, monkeypatch, launch, action, expected):
    root = tmp_path / "lobotomy"
    work = root / "profiles" / "work"
    work.mkdir(parents=True)
    (work / "config.yaml").write_text("{}\n", encoding="utf-8")
    monkeypatch.setattr(Path, "home", lambda: tmp_path)
    monkeypatch.setenv("LOBOTOMY_HOME", str(work if launch else root))
    monkeypatch.setenv("LOBOTOMY_DASHBOARD_BASIC_AUTH_USERNAME", "operator")
    import lobotomy_constants
    monkeypatch.setattr(lobotomy_constants, "_default_lobotomy_root_memo", None)

    from lobotomy_cli.web_server_gateway import _profile_action_environment

    env = _profile_action_environment(action)
    assert env["LOBOTOMY_HOME"] == str(work)
    assert env.get("LOBOTOMY_DASHBOARD_BASIC_AUTH_USERNAME") == expected


@pytest.mark.parametrize(("action", "expected"), [
    (["-p", "work", "gateway", "restart"], "operator"),
    (["-p", "other", "gateway", "restart"], None),
])
def test_a_pooled_backend_serving_another_profile_keeps_it_for_the_launch_profile_only(
        tmp_path, monkeypatch, action, expected):
    """A pooled ``--profile work serve`` binds the served profile as a scope override while the
    process env stays work's: the launch profile, not the override, decides who gets the name."""
    import lobotomy_constants
    import lobotomy_scope

    root = tmp_path / "lobotomy"
    for name in ("work", "other"):
        (root / "profiles" / name).mkdir(parents=True)
        (root / "profiles" / name / "config.yaml").write_text("{}\n", encoding="utf-8")
    monkeypatch.setattr(Path, "home", lambda: tmp_path)
    monkeypatch.setenv("LOBOTOMY_HOME", str(root / "profiles" / "work"))
    monkeypatch.setenv("LOBOTOMY_DASHBOARD_BASIC_AUTH_USERNAME", "operator")
    monkeypatch.setattr(lobotomy_constants, "_default_lobotomy_root_memo", None)

    from lobotomy_cli.web_server_gateway import _profile_action_environment

    token = lobotomy_scope.push_state(home=str(root / "profiles" / "other"))
    try:
        env = _profile_action_environment(action)
    finally:
        lobotomy_scope.pop_state(token)
    assert env["LOBOTOMY_HOME"] == str(root / "profiles" / action[1])
    assert env.get("LOBOTOMY_DASHBOARD_BASIC_AUTH_USERNAME") == expected
