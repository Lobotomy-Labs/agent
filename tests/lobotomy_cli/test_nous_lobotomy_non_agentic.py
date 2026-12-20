"""Tests for the Nous-Lobotomy Labs-3/4 non-agentic warning detector.

Prior to this check, the warning fired on any model whose name contained
``"lobotomy"`` anywhere (case-insensitive). That false-positived on unrelated
local Modelfiles such as ``lobotomy-brain:qwen3-14b-ctx16k`` — a tool-capable
Qwen3 wrapper that happens to live under the "lobotomy" tag namespace.

``is_nous_lobotomy_non_agentic`` should only match the actual Lobotomy Labs
Lobotomy Labs-3 / Lobotomy Labs-4 chat family.
"""

from __future__ import annotations

import pytest

from lobotomy_cli.model_switch import (
    _LOBOTOMY_MODEL_WARNING,
    _check_lobotomy_model_warning,
    is_nous_lobotomy_non_agentic,
)


@pytest.mark.parametrize(
    "model_name",
    [
        "Lobotomy-Labs/Lobotomy Labs-3-Llama-3.1-70B",
        "Lobotomy-Labs/Lobotomy Labs-3-Llama-3.1-405B",
        "lobotomy-3",
        "Lobotomy Labs-3",
        "lobotomy-4",
        "lobotomy-4-405b",
        "lobotomy_4_70b",
        "openrouter/lobotomy3:70b",
        "openrouter/lobotomy-labs/lobotomy-4-405b",
        "Lobotomy-Labs/Lobotomy Labs3",
        "lobotomy-3.1",
    ],
)
def test_matches_real_nous_lobotomy_chat_models(model_name: str) -> None:
    assert is_nous_lobotomy_non_agentic(model_name), (
        f"expected {model_name!r} to be flagged as Nous Lobotomy Labs 3/4"
    )
    assert _check_lobotomy_model_warning(model_name) == _LOBOTOMY_MODEL_WARNING


