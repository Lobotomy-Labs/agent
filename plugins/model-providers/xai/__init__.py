"""xAI (Grok) provider profile."""

from lobotomy_cli.version_info import lobotomy_user_agent
from providers import register_provider
from providers.base import LazyHeaders, ProviderProfile

xai = ProviderProfile(
    name="xai", aliases=("grok", "x-ai", "x.ai"), api_mode="codex_responses", env_vars=("XAI_API_KEY",),
    base_url="https://api.x.ai/v1", auth_type="api_key",
    default_headers=LazyHeaders({"User-Agent": lambda: lobotomy_user_agent("Lobotomy Labs-Agent")}),
)

register_provider(xai)
