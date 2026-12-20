# Lobotomy Labs CLI Reference

Live sources when anything looks stale: `lobotomy --help`, `lobotomy <command> --help`,
https://lobotomyagent.com/docs/reference/cli-commands

### Global Flags

```
lobotomy [flags] [command]        (no subcommand = interactive chat)

  --version, -V             Show version
  -z, --oneshot PROMPT      One-shot: print ONLY the final response (for scripts/pipes)
  -m MODEL  --provider P    Model/provider override for this invocation
  -t, --toolsets LIST       Comma-separated toolsets for this invocation
  --resume, -r SESSION      Resume session by ID or title
  --continue, -c [NAME]     Resume by name, or most recent session
  --worktree, -w            Isolated git worktree mode (parallel agents)
  --skills, -s SKILL        Preload skills (comma-separate or repeat)
  --profile, -p NAME        Use a named profile
  --yolo                    Skip dangerous command approval
  --tui / --cli             Force the Ink TUI / classic REPL
  --ignore-rules            Skip AGENTS.md/SOUL.md/memory/skill injection
  --safe-mode               Disable ALL customizations (troubleshooting)
  --pass-session-id         Include session ID in system prompt
```

### Chat

```
lobotomy chat [flags]
  -q, --query TEXT          Single query, non-interactive
  --image PATH              Attach a local image to a single query
  -Q, --quiet               Suppress banner, spinner, tool previews
  --checkpoints             Enable filesystem checkpoints (/rollback)
  --max-turns N             Cap tool-calling iterations
  --source TAG              Session source tag (default: cli)
```
(plus the global flags above)

### Configuration

```
lobotomy setup [section]      Wizard (model|tts|terminal|gateway|tools|agent)
lobotomy model                Interactive model/provider picker
lobotomy fallback [add|remove|list]  Fallback provider chain
lobotomy config [show|edit|get|set|unset|path|env-path|check|migrate]
lobotomy login / logout       OAuth sign-in / clear stored auth
lobotomy doctor [--fix]       Check dependencies and config
lobotomy status [--full]      Component summary (--full: every section)
```

### Tools & Skills

```
lobotomy tools [list|enable NAME|disable NAME]   Per-platform toolsets (curses UI with no args)

lobotomy skills list|browse|search QUERY|inspect ID
lobotomy skills install ID    Hub identifier OR a direct https://…/SKILL.md URL
lobotomy skills config        Enable/disable skills per platform
lobotomy skills check|update|uninstall|publish PATH
lobotomy skills tap add REPO  Add a GitHub repo as a skill source
lobotomy bundles              Skill bundles (one /<name> alias loads several skills)
```

### MCP Servers

```
lobotomy mcp add NAME (--url or --command) | remove | list | test NAME
lobotomy mcp add NAME --url URL --auth oauth   Remote server with OAuth sign-in
lobotomy mcp configure NAME             Toggle tool selection
lobotomy mcp-serve                      Run Lobotomy Labs as an MCP server (mcp-serve plugin)
```
Details (transport, tool discovery): `references/native-mcp.md`.

### Gateway (Messaging Platforms)

```
lobotomy gateway run|install|start|stop|restart|status|setup
```

20+ platforms: Telegram, Discord, Slack, WhatsApp (Baileys + Business Cloud API), iMessage (Photon — `lobotomy photon setup`), Signal, Email, SMS, Matrix, Mattermost, Teams, LINE, SimpleX, ntfy, Google Chat, Home Assistant, DingTalk, Feishu, WeCom, Weixin, API Server, Webhooks. Open WebUI connects via the API Server adapter. Most adapters ship under `plugins/platforms/`.
Docs: https://lobotomyagent.com/docs/user-guide/messaging/

### Sessions

```
lobotomy sessions list|browse|rename ID TITLE|delete ID|export OUT|prune|stats
```

### Cron / Webhooks

```
lobotomy cron list|create SCHED|edit ID|pause|resume|run ID|remove|status
    Schedules: '30m', 'every 2h', '0 9 * * *', ISO timestamp
lobotomy webhook subscribe NAME|list|remove NAME|test NAME
```
Webhook payloads/routes: `references/webhooks.md`.

### Profiles

```
lobotomy profile list|create NAME (--clone|--clone-all|--clone-from)|use|show|delete
lobotomy profile rename A B | alias NAME | export NAME | import FILE
lobotomy profile migrate-identity A B   Retry a completed rename's session/routing identity migration
```

### Credentials & Pools

```
lobotomy auth                 Interactive credential manager
lobotomy auth add [PROVIDER]  Add OAuth or API-key credential (nous, openai-codex, qwen-oauth, …)
lobotomy auth list|remove P IDX|reset PROVIDER|status
```
Multiple credentials per provider form a pool that rotates automatically and skips exhausted keys.

### Other

```
lobotomy desktop / gui        Native desktop app
lobotomy dashboard            Web admin panel + embedded chat (--stop / --status)
lobotomy proxy                provider-compatible local proxy backed by an OAuth provider
lobotomy portal               Quick setup / sign in via Lobotomy Portal
lobotomy kanban <verb>        Multi-agent work-queue board
lobotomy project              Named multi-folder workspaces (see references/projects-and-folders.md)
lobotomy skin list|use|set    Switch/tweak skins (see references/themes.md)
lobotomy pets <verb>          Pet mascots (see references/petdex.md)
lobotomy memory setup|status|off|reset   Memory provider
lobotomy secrets bitwarden|onepassword   External secret stores
lobotomy moa                  Mixture-of-Agents slots
lobotomy hooks / security / backup / import / checkpoints / console
lobotomy logs [-f] [errors]   View agent/error logs
lobotomy send                 One-off message through a gateway platform
lobotomy pairing / plugins / insights / journey / computer-use
lobotomy acp                  ACP server (IDE integration)
lobotomy completion bash|zsh|fish
lobotomy update / uninstall
```

Plugin- and provider-supplied subcommands (e.g. `lobotomy photon setup`) only appear once their plugin is installed/active. Importing from OpenClaw, coding-agent CLI, Codex CLI or Cursor (`lobotomy import-agent <agent>`, plus the older `lobotomy claw migrate|cleanup`) comes from the `agent-importers` plugin; a fresh `lobotomy setup` that finds one of those agents offers to install it.

### Where to Find Things

| Looking for... | Location |
|---|---|
| Config options | `lobotomy config edit` · [Configuration docs](https://lobotomyagent.com/docs/user-guide/configuration) |
| Tools / toolsets | `lobotomy tools list` · [Tools reference](https://lobotomyagent.com/docs/reference/tools-reference) |
| Skills catalog | `lobotomy skills browse` · [Skills catalog](https://lobotomyagent.com/docs/reference/skills-catalog) |
| Provider setup | `lobotomy model` · [Providers guide](https://lobotomyagent.com/docs/integrations/providers) |
| Env variables | `lobotomy config env-path` · [Env vars reference](https://lobotomyagent.com/docs/reference/environment-variables) |
| Gateway logs | `~/.lobotomy/logs/gateway.log` (or `lobotomy logs`) |
| Sessions | `lobotomy sessions browse` (reads state.db) |
