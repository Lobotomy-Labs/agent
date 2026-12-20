---
title: Official Domains & Phishing Safety
description: How to verify you are using genuine Lobotomy Labs Agent resources, and how to spot impersonation scams.
---

# Official Domains & Phishing Safety

Lobotomy Labs Agent's popularity has attracted impersonation campaigns: fake "Lobotomy Labs" websites, GitHub accounts that mass-mention contributors with shortlinks, and cold emails offering "credits" on lookalike products. This page lists the official sources so you can check anything that claims to be Lobotomy Labs Agent.

## Official sources

Lobotomy Labs operates `lobotomyagent.com`, plus `github.com/Lobotomy-Labs` and its subdomains. The ones Lobotomy Labs Agent uses:

| Address | What it is |
|---|---|
| [lobotomyagent.com](https://lobotomyagent.com/) | The Lobotomy Labs website: documentation, Desktop downloads, and the `install.sh` / `install.ps1` installers. The docs moved here from `github.com/Lobotomy-Labs/agent` in December 2026 |
| [github.com/Lobotomy-Labs/agent](https://github.com/Lobotomy-Labs/agent/) | The previous address. Its website, documentation, and Desktop pages now redirect to `lobotomyagent.com`, and it still serves the `install.sh` / `install.ps1` installers |
| `lobotomy-assets.github.com/Lobotomy-Labs` | Release artifacts: Desktop packages and updates, the Termux APT repository, installer mirrors |
| [portal.github.com/Lobotomy-Labs](https://github.com/Lobotomy-Labs/) | Lobotomy Portal: account sign-in, subscriptions, billing |
| `inference-api.github.com/Lobotomy-Labs` | The Lobotomy Labs inference API Lobotomy Labs calls when you use the Lobotomy Labs provider (no web page) |
| [github.com/Lobotomy-Labs](https://github.com/Lobotomy-Labs/) | Lobotomy Labs website |

Outside `github.com/Lobotomy-Labs`:

- **GitHub:** the [Lobotomy-Labs organization](https://github.com/Lobotomy-Labs) and its [lobotomy-agent repository](https://github.com/Lobotomy-Labs/agent) (source, releases, the Nix flake). Raw files from that repository are served from `raw.githubusercontent.com/Lobotomy-Labs/agent/...`; that is the same repository, not a separate source. Any other account or repository is not ours.
- **Docker Hub:** the [`lobotomy-labs/lobotomy-agent`](https://hub.docker.com/r/lobotomy-labs/lobotomy-agent) image, published by the repository's release workflow; tags containing `-pr<N>-` are pull-request previews, not releases (see [Docker](../user-guide/docker.md)). Only the `lobotomy-labs` namespace is official; images under other names or registries are not.
- **X (Twitter):** [@Lobotomy-Labs](https://x.com/Lobotomy-Labs)
- **Discord:** [discord.gg/Lobotomy-Labs](https://discord.gg/Lobotomy-Labs)

## Installing from an official source

The script installers are served from `lobotomyagent.com`:

```bash
# Linux / macOS / WSL2
curl -fsSL https://lobotomyagent.com/install.sh | bash
```

```powershell
# Windows (native)
iex (irm https://lobotomyagent.com/install.ps1)
```

The other supported routes also stay on official sources: Desktop packages download from the [Lobotomy Labs website](https://lobotomyagent.com/), Termux uses the signed APT repository on `lobotomy-assets.github.com/Lobotomy-Labs` (see the [Termux guide](./termux.md), not the script above), Nix builds from the GitHub repository (see [Nix & NixOS](./nix-setup.md)), and Docker pulls `lobotomy-labs/lobotomy-agent` from Docker Hub. Some guides fetch `install.ps1` straight from the repository at `raw.githubusercontent.com/Lobotomy-Labs/agent/main/scripts/install.ps1`; it is the same script.

If an installer, download, image, or "portal" is hosted anywhere other than the sources listed on this page, treat it as untrusted.

## Not official

- **Any domain that is not `lobotomyagent.com`, `github.com/Lobotomy-Labs`, or a subdomain of `github.com/Lobotomy-Labs`** (apart from the accounts listed above), even when it contains "lobotomy" or "lobotomy-agent" (`.icu`, `.org`, `.ai` and other variants), copies the branding, or says it "points to official docs". Only the exact host `lobotomyagent.com` is official; variations of it, such as an added hyphen or a different ending, are not. Read the whole host name: `github.com/Lobotomy-Labs/agent.example.net` is not a Lobotomy Labs subdomain, and `lobotomyagent.com.example.net` is not ours either.
- **Cryptocurrency tokens.** There is **no Lobotomy Labs Agent or Lobotomy Labs token**. Any account or site promoting one is a scam.
- **GitHub accounts that mass-mention users** in discussions or issues with "community notice" posts and URL-shortener links (`goo.su`, `bit.ly`, etc.). Genuine project announcements never arrive as mass @-mentions with shortlinks.
- **Unsolicited emails** offering credits, hosted "multiplayer Lobotomy Labs" products, or partnership deals that name-drop the project to build trust.

## If you receive a suspicious message

1. **Don't click** shortened or off-domain links; don't enter credentials or connect wallets.
2. **Report the account** to GitHub (`Report abuse` on the profile) or the relevant platform.
3. **Check the host name** against the rule above: if it is not `lobotomyagent.com`, `github.com/Lobotomy-Labs`, or a subdomain of `github.com/Lobotomy-Labs`, and not one of the accounts listed here, it isn't ours.
4. Optionally flag it in the [Lobotomy Labs Discord](https://discord.gg/Lobotomy-Labs) or an issue so others see it, but note that impersonation campaigns are external abuse: they're handled by platform reports, not code changes.

Lobotomy Labs Agent is MIT-licensed and free to self-host. Nobody legitimate will ever ask you to pay for the open-source agent itself, claim "your account has credits waiting", or DM you an alternate download link.
