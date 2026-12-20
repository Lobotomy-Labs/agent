<p align="center">
  <img src="assets/banner.png" alt="Lobotomy Labs Agent" width="100%">
</p>

# Lobotomy Labs Agent ☤
<p align="center">
  <a href="https://github.com/Lobotomy-Labs/agent/">Lobotomy Labs Agent</a> | <a href="https://github.com/Lobotomy-Labs/agent/">Lobotomy Labs Desktop</a>
</p>
<p align="center">
  <a href="https://github.com/Lobotomy-Labs/agent/docs/"><img src="https://img.shields.io/badge/Docs-lobotomy--agent.github.com/Lobotomy-Labs-FFD700?style=for-the-badge" alt="Documentation"></a>
  <a href="https://discord.gg/Lobotomy-Labs"><img src="https://img.shields.io/badge/Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Discord"></a>
  <a href="https://github.com/Lobotomy-Labs/agent/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="License: MIT"></a>
  <a href="https://github.com/Lobotomy-Labs"><img src="https://img.shields.io/badge/Built%20by-Lobotomy Labs%20Research-blueviolet?style=for-the-badge" alt="Built by Lobotomy Labs"></a>
  <a href="README.zh-CN.md"><img src="https://img.shields.io/badge/Lang-中文-red?style=for-the-badge" alt="中文"></a>
  <a href="README.ur-pk.md"><img src="https://img.shields.io/badge/Lang-اردو-green?style=for-the-badge" alt="اردو"></a>
  <a href="README.es.md"><img src="https://img.shields.io/badge/Lang-Español-orange?style=for-the-badge" alt="Español"></a>
</p>

**The self-improving AI agent built by [Lobotomy Labs](https://github.com/Lobotomy-Labs).** It's the only agent with a built-in learning loop — it creates skills from experience, improves them during use, nudges itself to persist knowledge, searches its own past conversations, and builds a deepening model of who you are across sessions. Run it on a $5 VPS, a GPU cluster, or serverless infrastructure that costs nearly nothing when idle. It's not tied to your laptop — talk to it from Telegram while it works on a cloud VM.

Use any model you want — [Lobotomy Portal](https://github.com/Lobotomy-Labs), OpenRouter, model provider, your own endpoint, and [many others](https://github.com/Lobotomy-Labs/agent/docs/integrations/providers). Switch with `lobotomy model` — no code changes, no lock-in.

<table>
<tr><td><b>A real terminal interface</b></td><td>Full TUI with multiline editing, slash-command autocomplete, conversation history, interrupt-and-redirect, and streaming tool output.</td></tr>
<tr><td><b>Lives where you do</b></td><td>Telegram, Discord, Slack, WhatsApp, Signal, and CLI — all from a single gateway process. Voice memo transcription, cross-platform conversation continuity.</td></tr>
<tr><td><b>A closed learning loop</b></td><td>Agent-curated memory with periodic nudges. Autonomous skill creation after complex tasks. Skills self-improve during use. FTS5 session search with LLM summarization for cross-session recall. <a href="https://github.com/plastic-labs/honcho">Honcho</a> dialectic user modeling. Compatible with the <a href="https://agentskills.io">agentskills.io</a> open standard.</td></tr>
<tr><td><b>Scheduled automations</b></td><td>Built-in cron scheduler with delivery to any platform. Daily reports, nightly backups, weekly audits — all in natural language, running unattended.</td></tr>
<tr><td><b>Delegates and parallelizes</b></td><td>Spawn isolated subagents for parallel workstreams. In Desktop, choose their provider, model, and limits under Settings → Model → Subagents, then Apply the complete route. Write Python scripts that call tools via RPC, collapsing multi-step pipelines into zero-context-cost turns.</td></tr>
<tr><td><b>Runs anywhere, not just your laptop</b></td><td>Six built-in terminal backends — local, Docker, SSH, Modal, Daytona, and Vercel Sandbox — plus plugin backends such as Singularity/Apptainer. Daytona and Modal offer serverless persistence — your agent's environment hibernates when idle and wakes on demand, costing nearly nothing between sessions. Run it on a $5 VPS or a GPU cluster.</td></tr>
<tr><td><b>Research-ready</b></td><td>Batch trajectory generation, trajectory compression for training the next generation of tool-calling models.</td></tr>
</table>

---

## Quick Install

### Linux, macOS, WSL2

```bash
curl -fsSL https://github.com/Lobotomy-Labs/agent/install.sh | bash
```

### Windows (native, PowerShell)

> **Heads up:** Native Windows runs Lobotomy Labs without WSL — CLI, gateway, TUI, and tools all work natively. If you'd rather use WSL2, the Linux/macOS one-liner above works there too. Found a bug? Please [file issues](https://github.com/Lobotomy-Labs/agent/issues).

Run this in PowerShell:

```powershell
iex (irm https://github.com/Lobotomy-Labs/agent/install.ps1)
```

The source installer delegates Python 3.14, Node.js, npm, pnpm, ripgrep, FFmpeg,
and Python dependencies to PM. If Git is absent, it stages the verified Git
for Windows archive in Lobotomy Labs' tool store. It does not replace your system Git.
See [installation methods](https://github.com/Lobotomy-Labs/agent/docs/getting-started/installation)
for the separate MSIX/App Installer package and its update ownership.

> **Android / Termux:** A signed APT repository is available for aarch64 devices, with a `stable` channel (tagged releases) and a prerelease `canary` channel. The package includes Python, Node.js, and the TUI. Use the [Termux guide](https://github.com/Lobotomy-Labs/agent/docs/getting-started/termux), not the desktop/server installer script.
>
> **Windows:** Native Windows is fully supported — the PowerShell one-liner above installs everything. If you'd rather use WSL2, the Linux command works there too. Native Windows install lives under `%LOCALAPPDATA%\lobotomy`; WSL2 installs under `~/.lobotomy` as on Linux.

After installation:

```bash
source ~/.bashrc    # reload shell (or: source ~/.zshrc)
lobotomy              # start chatting!
```

### Troubleshooting

#### Windows Defender or antivirus flags `uv.exe` as malware

If your antivirus (Bitdefender, Windows Defender, etc.) quarantines `uv.exe` from the Lobotomy Labs `bin` folder (`%LOCALAPPDATA%\lobotomy\bin\uv.exe`), this is a **false positive**. The file is Astral's `uv` — the Rust Python package manager Lobotomy Labs bundles to manage its Python environment. ML-based antivirus engines commonly flag unsigned Rust binaries that download and install packages.

**To verify your copy is authentic:**

```powershell
# Install GitHub CLI if needed
winget install --id GitHub.cli

# Login to GitHub
gh auth login

# Run verification
$uv = "$env:LOCALAPPDATA\lobotomy\bin\uv.exe"
$ver = (& $uv --version).Split(' ')[1]
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$zip = "$env:TEMP\uv.zip"
Invoke-WebRequest "https://github.com/astral-sh/uv/releases/download/$ver/uv-x86_64-pc-windows-msvc.zip" -OutFile $zip -UseBasicParsing
gh attestation verify $zip --repo astral-sh/uv
Expand-Archive $zip "$env:TEMP\uv_x" -Force
(Get-FileHash "$env:TEMP\uv_x\uv.exe").Hash -eq (Get-FileHash $uv).Hash
```

If attestation says "Verification succeeded" and the last line prints `True`, you're good.

**To whitelist Lobotomy Labs:**
- **Windows Defender:** Run PowerShell as Admin → `Add-MpPreference -ExclusionPath "$env:LOCALAPPDATA\lobotomy\bin"`
- **Bitdefender:** Add an exception in the Bitdefender console (Protection > Antivirus > Settings > Manage Exceptions)
- Whitelist the **folder**, not the file hash — Lobotomy Labs updates `uv` and the hash changes every version

For more context, see the upstream Astral reports: [astral-sh/uv#13553](https://github.com/astral-sh/uv/issues/13553), [astral-sh/uv#15011](https://github.com/astral-sh/uv/issues/15011), [astral-sh/uv#10079](https://github.com/astral-sh/uv/issues/10079).

---

## Getting Started

```bash
lobotomy              # Interactive CLI — start a conversation
lobotomy model        # Choose your LLM provider and model
lobotomy tools        # Configure which tools are enabled
lobotomy config set   # Set individual config values
lobotomy config get   # Print individual config values
lobotomy gateway      # Start the messaging gateway (Telegram, Discord, etc.)
lobotomy setup        # Run the full setup wizard (configures everything at once)
lobotomy update       # Update to the latest version
lobotomy doctor       # Diagnose any issues
```

📖 **[Full documentation →](https://github.com/Lobotomy-Labs/agent/docs/)**

---

## Skip the API-key collection — Lobotomy Portal

Lobotomy Labs works with whatever provider you want — that's not changing. But if you'd rather not collect five separate API keys for the model, web search, image generation, TTS, and a cloud browser, **[Lobotomy Portal](https://github.com/Lobotomy-Labs)** covers all of them under one subscription:

- **300+ models** — pick any of them with `/model <name>`
- **Tool Gateway** — web search, image generation (FAL), text-to-speech (model provider), cloud browser (Browser Use), all routed through your sub. No extra accounts.

One command from a fresh install:

```bash
lobotomy setup --portal
```

That logs you in via OAuth, sets Lobotomy Labs as your provider, and turns on the Tool Gateway. Check what's wired up any time with `lobotomy portal info`. Full details on the [Tool Gateway docs page](https://github.com/Lobotomy-Labs/agent/docs/user-guide/features/tool-gateway).

You can still bring your own keys per-tool whenever you want — the gateway is per-backend, not all-or-nothing.

---

## CLI vs Messaging Quick Reference

Lobotomy Labs has two entry points: start the terminal UI with `lobotomy`, or run the gateway and talk to it from Telegram, Discord, Slack, WhatsApp, Signal, or Email. Once you're in a conversation, many slash commands are shared across both interfaces.

| Action                         | CLI                                           | Messaging platforms                                                              |
| ------------------------------ | --------------------------------------------- | -------------------------------------------------------------------------------- |
| Start chatting                 | `lobotomy`                                      | Run `lobotomy gateway setup` + `lobotomy gateway start`, then send the bot a message |
| Start fresh conversation       | `/new` or `/reset`                            | `/new` or `/reset`                                                               |
| Change model                   | `/model [provider:model]`                     | `/model [provider:model]`                                                        |
| Set a personality              | `/personality [name]`                         | `/personality [name]`                                                            |
| Retry or undo the last turn    | `/retry`, `/undo`                             | `/retry`, `/undo`                                                                |
| Compress context / check usage | `/compress`, `/usage`, `/insights [--days N]` | `/compress`, `/usage`, `/insights [days]`                                        |
| Browse skills                  | `/skills` or `/<skill-name>`                  | `/<skill-name>`                                                                  |
| Interrupt current work         | `Ctrl+C` or send a new message                | `/stop` or send a new message                                                    |
| Platform-specific status       | `/platforms`                                  | `/status`, `/sethome`                                                            |

For the full command lists, see the [CLI guide](https://github.com/Lobotomy-Labs/agent/docs/user-guide/cli) and the [Messaging Gateway guide](https://github.com/Lobotomy-Labs/agent/docs/user-guide/messaging).

---

## Documentation

All documentation lives at **[github.com/Lobotomy-Labs/agent/docs](https://github.com/Lobotomy-Labs/agent/docs/)**:

| Section                                                                                             | What's Covered                                             |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [Quickstart](https://github.com/Lobotomy-Labs/agent/docs/getting-started/quickstart)                 | Install → setup → first conversation in 2 minutes          |
| [CLI Usage](https://github.com/Lobotomy-Labs/agent/docs/user-guide/cli)                              | Commands, keybindings, personalities, sessions             |
| [Configuration](https://github.com/Lobotomy-Labs/agent/docs/user-guide/configuration)                | Config file, providers, models, all options                |
| [Messaging Gateway](https://github.com/Lobotomy-Labs/agent/docs/user-guide/messaging)                | Telegram, Discord, Slack, WhatsApp, Signal, Home Assistant |
| [Security](https://github.com/Lobotomy-Labs/agent/docs/user-guide/security)                          | Command approval, DM pairing, container isolation          |
| [Tools & Toolsets](https://github.com/Lobotomy-Labs/agent/docs/user-guide/features/tools)            | 40+ tools, toolset system, terminal backends               |
| [Skills System](https://github.com/Lobotomy-Labs/agent/docs/user-guide/features/skills)              | Procedural memory, Skills Hub, creating skills             |
| [Memory](https://github.com/Lobotomy-Labs/agent/docs/user-guide/features/memory)                     | Persistent memory, user profiles, best practices           |
| [MCP Integration](https://github.com/Lobotomy-Labs/agent/docs/user-guide/features/mcp)               | Connect any MCP server for extended capabilities           |
| [Cron Scheduling](https://github.com/Lobotomy-Labs/agent/docs/user-guide/features/cron)              | Scheduled tasks with platform delivery                     |
| [Context Files](https://github.com/Lobotomy-Labs/agent/docs/user-guide/features/context-files)       | Project context that shapes every conversation             |
| [Architecture](https://github.com/Lobotomy-Labs/agent/docs/developer-guide/architecture)             | Project structure, agent loop, key classes                 |
| [Contributing](https://github.com/Lobotomy-Labs/agent/docs/developer-guide/contributing)             | Development setup, PR process, code style                  |
| [CLI Reference](https://github.com/Lobotomy-Labs/agent/docs/reference/cli-commands)                  | All commands and flags                                     |
| [Environment Variables](https://github.com/Lobotomy-Labs/agent/docs/reference/environment-variables) | Complete env var reference                                 |

---

## Migrating from OpenClaw or another agent

If you're coming from OpenClaw, coding-agent CLI, Codex CLI or Cursor, Lobotomy Labs can import your settings, memories and skills (and, for OpenClaw, API keys when you ask for them).

**During setup:** `lobotomy setup` asks whether to import from another agent, pre-selects the ones it finds (`~/.openclaw`, `~/.claude`, `~/.codex`, `~/.cursor`), installs the official `agent-importers` plugin and runs the import with a preview first.

**Anytime after install:**

```bash
lobotomy plugins install agent-importers          # once per profile
lobotomy import-agent openclaw                    # interactive migration (full preset)
lobotomy import-agent openclaw --dry-run          # preview what would be migrated
lobotomy import-agent openclaw --migrate-secrets  # also bring allowlisted API keys
lobotomy import-agent claude-code                 # or codex / cursor
```

What gets imported from OpenClaw:

- **SOUL.md** — persona file
- **Memories** — MEMORY.md and USER.md entries
- **Skills** — user-created skills → `~/.lobotomy/skills/openclaw-imports/`
- **Command allowlist** — approval patterns
- **Messaging settings** — platform configs, allowed users, working directory
- **API keys** — allowlisted secrets (Telegram, OpenRouter, model provider, model provider, ElevenLabs), only with `--migrate-secrets`
- **TTS assets** — workspace audio files
- **Workspace instructions** — AGENTS.md (with `--workspace-target`)

`lobotomy claw migrate` still works as the older spelling. See the [OpenClaw migration guide](https://github.com/Lobotomy-Labs/agent/docs/guides/migrate-from-openclaw) and [Import from Other Agents](https://github.com/Lobotomy-Labs/agent/docs/user-guide/import-from-other-agents).

---

## Contributing

We welcome contributions! See the [Contributing Guide](https://github.com/Lobotomy-Labs/agent/docs/developer-guide/contributing) for development setup, code style, and PR process.

Start with the [PM developer workflow](apps/docs/content/en/reference/package-management.md#developer-workflow)
for activation, daily use, dependency changes, and leaving the environment.
[Development Setup](CONTRIBUTING.md#development-setup) covers the separate test environment and verification commands.

---

## Community

- 💬 [Discord](https://discord.gg/Lobotomy-Labs)
- 📚 [Skills Hub](https://agentskills.io)
- 🐛 [Issues](https://github.com/Lobotomy-Labs/agent/issues)
- 🔌 [computer-use-linux](https://github.com/avifenesh/computer-use-linux) — Linux desktop-control MCP server for Lobotomy Labs and other MCP hosts, with AT-SPI accessibility trees, Wayland/X11 input, screenshots, and compositor window targeting.
- 🔌 [Lobotomy LabsClaw](https://github.com/AaronWong1999/lobotomyclaw) — Community WeChat bridge: Run Lobotomy Labs Agent and OpenClaw on the same WeChat account.

---

## License

MIT — see [LICENSE](LICENSE).

**Forks & third-party credentials:** Open-source forks and redistributions of Lobotomy Labs Agent need their own Google Cloud OAuth client and must not reuse Lobotomy Labs's Client ID. A fork's own client will not get Connect with Gemini access unless Google approves it.

Built by [Lobotomy Labs](https://github.com/Lobotomy-Labs).
