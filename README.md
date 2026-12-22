<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/images/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/images/logo-light.svg" />
    <img src="assets/images/logo-light.svg" alt="Shift" height="48" />
  </picture>
</p>

<p align="center">
  <strong>Shift · One bug, competing patches, independent tests.</strong><br />
  An open-source coding agent harness for Claude Code, Codex, your terminal or a local workspace.
</p>

<p align="center">
  <a href="https://github.com/chen9965/shift/releases/tag/v0.3.0"><img src="https://img.shields.io/badge/release-v0.3.0-365ABA?style=flat-square" alt="Release v0.3.0" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1F2937?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Linux%20%7C%20Windows-4B5563?style=flat-square" alt="macOS | Linux | Windows" />
  <a href="#benchmarks"><img src="https://img.shields.io/badge/HARD--51-48%2F51%20reported-16A34A?style=flat-square" alt="SWE-bench Pro HARD-51 94.12%" /></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="#quickstart">Quickstart</a> · <a href="#mcp-and-skills">MCP &amp; Skill</a> · <a href="#architecture">Architecture</a> · <a href="#skill-market">Skill Market</a> · <a href="#benchmarks">Benchmarks</a>
</p>

**A cache setting of zero turns into 60 seconds after restart.** Two patches pass the usual cases. One uses `ttl || 60`, the other `ttl ?? 60`. A test written from the contract alone separates them: an explicit zero must stay zero.

[Fast Arena](src/server/team-plan.ts) gives one model three parallel jobs after scouting. Two workers approach the fix independently. A third designs checks from the requirements without seeing either patch. A judge compares diffs and test evidence. The cache example is illustrative. See the [task ledger](experiments/swebench-pro/README.md#task-ledger) for recorded cases.

**Project result** · DeepSeek V4.1 Flash **1017** resolved **48/51** tasks on the SWE-bench Pro V2 HARD-51 subset. Average per attempt: **$0.38 in OpenCode Go allowance** or **$0.64 at API list prices**. [Inspect the misses and recount the costs](#benchmarks).

[Download for Windows](https://github.com/chen9965/shift/releases/tag/v0.3.0) · [Try CLI / MCP](#quickstart) · [Read the scheduler](src/server/teams.ts)

![Reviewing a parallel run in Shift](assets/images/ui-diff.png)

---

## Quickstart

**Windows x64** — [Download the installer](https://github.com/chen9965/shift/releases/download/v0.3.0/Shift-Setup-0.3.0-x64.exe). Open Shift, connect a model in Settings and describe a task in Chat or Parallel. No repository is needed to ask questions. Model calls use your provider's quota.

**Working with files** — Choose a folder when you need it. Separate Git worktrees require a clean repository root on a branch with a commit. Check changes and test results before applying a fix.

**CLI and Web** — The commands below require Node.js 24+. Web users on v0.3.0 should use an existing client or a provider environment variable. The desktop credential vault is unavailable on Web.

<a id="mcp-and-skills"></a>
### 1. Skill, MCP or CLI

```bash
# Install the portable Shift Arena skill (works across 30+ coding agents)
npx skills add chen9965/shift

# Register MCP for this project (macOS, Linux or WSL). For native Windows use the JSON below.
claude mcp add shift -- npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz mcp

# Auto-detect local agents and print/install setup configs
npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz setup --install-skills

# Or run Shift Arena directly from your terminal
npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz arena "Fix retry backoff edge case" --tier fast
```

#### Claude Code on Windows 11

With Node.js 24+ and `npx` on PATH, merge the `shift` entry into the top-level `mcpServers` in `%USERPROFILE%\.claude.json` for [all projects](https://code.claude.com/docs/en/mcp#user-scope). Keep existing entries. Choose this or the CLI registration above.

```json
{
  "mcpServers": {
    "shift": {
      "command": "cmd.exe",
      "args": ["/d", "/c", "npx", "-y", "https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz", "mcp"],
      "env": {}
    }
  }
}
```

Restart Claude Code. In PowerShell, run `claude mcp get shift` and look for `Connected`. In Claude Code, open `/mcp` and check for `shift_connections`, `shift_arena_solve`, `shift_parallel_run` and `shift_run_status`. Call `shift_connections` to check available models before starting a task.

Use a signed-in native CLI or set a provider key in the environment that launches Claude Code. Keep secrets out of the JSON. [v0.3.0](https://github.com/chen9965/shift/blob/v0.3.0/src/mcp/runtime.ts) detects `DEEPSEEK_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` and `GEMINI_API_KEY`. The [source build](src/mcp/runtime.ts) also detects `AIMLAPI_API_KEY`.

#### MCP data flow (v0.3.0)

- **Model provider** — Each [worker](https://github.com/chen9965/shift/blob/v0.3.0/src/server/team-plan.ts) sends its goal, instructions and applicable skills to the selected model. Requests can include upstream results, file references or excerpts, earlier messages in that Shift session and [tool output](https://github.com/chen9965/shift/blob/v0.3.0/src/server/api-model.ts) such as file contents, diffs and test logs. Reviewers may also receive patch audit findings and code excerpts.
- **MCP client** — [Run results](https://github.com/chen9965/shift/blob/v0.3.0/src/mcp/server.ts) can include workspace paths, summaries, usage and patches from up to four tasks. The client may forward these to its own model. `includeDiff: false` on `shift_run_status` omits the separate patches from that reply only.
- **Local storage** — Shift keeps Git worktrees and its session/event database (Windows default `%APPDATA%\Shift\data\mcp-runtime\shift.sqlite`) on disk. It does not automatically upload the whole repository or database. Keep secrets out of files and logs that agents can read. Package downloads, native CLIs and test commands can make their own network requests.

#### Resume interrupted Arena work (source checkout, unavailable in v0.3.0)

The CLI prints the run ID to stderr at startup. Once the original process exits, run `shift arena --resume <runId>` with the same local data. Repeat the original `--data-dir` if you used one. On the web, open the parallel task in its conversation and choose **Resume unfinished tasks**.

Only paused Fast and Full Arena runs are eligible. Completed branches, model choices and approvals are preserved. Interrupted steps start over and consume quota. For edits, keep the original repository clean at the same commit and preserve the recorded candidate worktrees. Older write runs without snapshots cannot be verified. Handle failures or cancellations separately. Only one instance can own a data directory at a time.

### 2. macOS / Linux / Windows · One-Line Local Web Workspace (No Electron download)

Requires Node.js 24+ and Git. Run directly inside any repository — zero `git clone` needed:

```bash
npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz
```

Or build and run locally from source:

```bash
git clone https://github.com/chen9965/shift.git
cd shift
npm ci
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm --prefix desktop ci
npm run build:web
npm run web -- --workspace /path/to/your-repo
```

This binds `127.0.0.1` with a one-time bootstrap token, pre-grants your current repository, and opens the full bilingual (`EN / 中文`) Shift workspace & live Pixel Office in your default browser. Native local subscriptions (`claude`, `codex`, `opencode`, `agy`), Ollama/LM Studio, and environment-variable API keys work out of the box. Use `--workspace <dir>`, `--port <n>` for SSH forwarding, or `--no-open` on headless hosts.

### 3. Windows x64 · Native Desktop Installer

- **One-prompt install via your existing coding agent** (paste into Claude Code, Codex, or OpenCode):
  ```text
  Read https://github.com/chen9965/shift/blob/main/AGENTS.md, download the latest GitHub Release, verify SHA256SUMS, install Shift, and connect my current model.
  ```
- **Manual installer**: Download `Shift-Setup-<version>-x64.exe`, `Install-Shift.ps1`, `Connect-Shift.ps1`, and `SHA256SUMS` from [GitHub Releases](https://github.com/chen9965/shift/releases).

### 4. Native Electron Desktop App from Source (macOS / Linux / Windows)

```bash
git clone https://github.com/chen9965/shift.git
cd shift
npm ci
npm --prefix desktop ci
npm run build:desktop
npm run desktop
```

The desktop shell adds OS-encrypted credential storage (DPAPI / Keychain) and system tray notifications. To build the Windows NSIS installer and SHA-256 bundle, run `npm run package:win` (outputs to `desktop/release/<version>/publish/`).

---

## Why Shift

<a id="architecture"></a>
### Choosing a parallel strategy

| Situation | How Shift handles it |
| --- | --- |
| Two plausible fixes for one bug | `--tier fast` pairs a minimal patch with an edge-case approach. A separate worker designs checks before the judge sees the candidates together. |
| Different patches pass the existing tests | `--tier full` adds a third implementation and a differential test author to look for inputs where the candidates disagree. |
| Several tasks with dependencies | MCP's `shift_parallel_run` schedules ready tasks together. Downstream workers get scoped findings and file references. |

When the [isolation checks](src/server/git.ts) pass, concurrent writers can work in separate Git worktrees. Review the diff and test output before adopting a change. Multiple model calls add overhead. Save them for ambiguous fixes where missing an edge case is expensive.

<table>
  <tr>
    <td width="50%"><img src="assets/images/ui-dag.png" alt="Live parallel task dependency DAG" /></td>
    <td width="50%"><img src="assets/images/ui-artifact.png" alt="Inline interactive HTML report preview" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Parallel board · live dependency DAG and worker status</sub></td>
    <td align="center"><sub>Interactive HTML diagnostics rendered directly in chat</sub></td>
  </tr>
</table>

<a id="skill-market"></a>
### Hire Experts as AI Employees & Skill Market

Instead of pasting fragile prompt templates into every chat, Shift introduces an **Employee-based Skill system** backed by a **built-in Skill Market**:

- **Hire industry experts onto your team**: Turn proven open methodologies into persistent **AI Employees** on your roster — each with its own avatar, role title, and auditable work history.
- **Bundled expert playbooks out of the box**: Start immediately with open methodologies like **Garry Tan (`gstack` product review)** and **Matt Pocock (TDD red-green-refactor)**, ready to review scope or drive tests alongside your coding agents.
- **Built-in Skill Market**: Discover, search, and **1-click Hire** skills directly from **skills.sh**, **any GitHub repository**, or **your local folders** — pinned by commit or content hash so updates stay explicit and verifiable.
- **Compose specialist teams in parallel**: Assign different hired employees to separate roles inside the same parallel DAG (e.g., product reviewer + TDD engineer + implementation workers) or run any specialist one-on-one.

<table>
  <tr>
    <td width="50%"><img src="assets/images/ui-skill-market.png" alt="Built-in Skill Market with Garry Tan, Matt Pocock, and Obra playbooks" /></td>
    <td width="50%"><img src="assets/images/ui-employees.png" alt="Hired AI Employees roster staffed into Shift Arena parallel orchestration" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Built-in Skill Market · browse, pin & hire expert playbooks</sub></td>
    <td align="center"><sub>Hired AI Employees · pixel-art expert roster ready for parallel teams</sub></td>
  </tr>
</table>

### Native Subscriptions & 4-Protocol Model Gateway

| Source | Built-in Behavior |
| :--- | :--- |
| **Local subscriptions** | Reuse signed-in Claude Code, Codex, OpenCode and Antigravity clients. Models and quotas depend on the provider. |
| **Models.dev 280+ & 4 Protocols** | Native `openai-compatible`, `openai-responses`, `anthropic-messages`, and `google-generative`; desktop stores keys in OS encrypted storage (DPAPI / Keychain), web mode reads env vars — never plaintext config. |
| **Local Runtimes** | Zero-key connection to **Ollama**, **LM Studio**, and **Magpie**. |
| **Account failover** | Ordered multi-account pools fail over on pre-first-byte `429 / 502 / 503 / 504 / 529` errors with full audit trace. |

### Workspace Controls & Prefix-Rule Approval

Execution controls and permissions inherit automatically across single chats, goals, worktrees, and parallel teams:

- **Muscle-memory controls**: Inline `Shift+Tab` Execute / Plan toggle, universal `Esc` stop brake, `/` slash commands, workspace-preserving `Ctrl+N`, and cross-provider model search.
- **Silent read-only + per-prefix "Always Allow"**: Safe read-only checks (`git status`, `git diff`, `rg`, `docker ps`) run silently in every mode; approval prompts suggest canonical prefixes (e.g. `run_command(npm run dev *)`) persisted per workspace or globally.
- **Declarative `Deny > Ask > Allow` engine**: Manage command-prefix and path-glob rules visually with safe wrapper stripping and quote-aware compound command splitting (`&&`, `|`). Attach feedback on deny to steer the model immediately.
- **Non-bypassable safety redlines**: Even in `auto` mode, destructive commands (`rm -rf`, `git reset --hard`, `git push --force`, `sudo`), **`.env` / private-key writes**, and out-of-workspace writes always require confirmation, and child processes scrub API-key env vars (`scrubCommandEnv`).

<table>
  <tr>
    <td width="50%"><img src="assets/images/ui-connections.png" alt="Native subscriptions and 280+ API providers" /></td>
    <td width="50%"><img src="assets/images/ui-approval.png" alt="Tiered approval modes and prefix rule manager" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Local subscriptions, local gateways & 280+ API catalog</sub></td>
    <td align="center"><sub>Approval modes & declarative prefix rules (Deny > Ask > Allow)</sub></td>
  </tr>
</table>

<details>
<summary>Keyboard shortcuts & slash commands</summary>

| Shortcut / Command | Action |
| :--- | :--- |
| `Shift+Tab` | Toggle **Execute** / read-only **Plan** mode in the composer |
| `Ctrl+Shift+A` | Open approval mode selector (`ask` / `auto-edit` / `auto`) |
| `Esc` | Dismiss popovers/drawers, or act as universal stop brake while running |
| `Ctrl+N` | New session inheriting the active project directory |
| `Ctrl+,` | Open Settings (Execution & Approval / Models & Connections) |
| `/plan` · `/goal` · `/swarm` · `/diff` · `/new` | Switch mode, open Diff view, or start a new session |

</details>

---

<a id="benchmarks"></a>
## HARD-51 run report

The project recorded one Shift Arena v5 run across 11 repositories. The evaluation harness uses separate containers, while the CLI uses a local workspace.

| Published measure | Result |
| --- | --- |
| DeepSeek V4.1 Flash **1017** | 48/51 resolved (94.12%). Misses: #7, #18, #48. |
| OpenCode Go allowance equivalent | $19.52 total · $0.38 per attempt |
| API list-price estimate | $32.53 total · $0.64 per attempt |

**Model snapshot** · This run used 1017. The [historical single-agent reference](experiments/swebench-pro/runner.mjs#L47) is **45/51 (88.24%)**. The difference in totals is 3 tasks (5.88 percentage points). [DeepSeek released 1214 on December 14](https://api-docs.deepseek.com/updates/). No 1214 result is reported here.

Both prices describe the same run, including misses and excluding compute. The ledger records a switch to candidate C on Flipt #15 and Open Library #33, and a rollback on Navidrome #39. A matched solo run would be needed to measure the net gain from parallelism.

Run `node experiments/swebench-pro/ledger.mjs` from a checkout to recount the published rows offline. The raw patches and verifier logs are absent, so independent grading requires a fresh evaluation.

[Report a case where patches disagree](https://github.com/chen9965/shift/issues/new?template=arena-case.md) · [Task ledger and rerun instructions](experiments/swebench-pro/README.md) · [Agent code](experiments/swebench-pro/agents.mjs) · [v0.3.0 demo](assets/out/shift-v0.3.0-launch.mp4)

---

## Architecture & Development

| Path | Role |
| :--- | :--- |
| [`src/cli.ts`](src/cli.ts) & [`src/core/native-ui.ts`](src/core/native-ui.ts) | CLI entry (`shift`, `shift mcp`, `shift arena`, `shift setup`), local web launcher & OS integrations |
| [`src/mcp`](src/mcp) & [`skills/shift-arena`](skills/shift-arena/SKILL.md) | Zero-dependency stdio MCP server, headless parallel runtime, and portable `skills.sh` skill pack |
| [`src/server`](src/server) | Local orchestration service, adaptive Arena scheduler (`teams.ts`, `team-plan.ts`), prefix-rule approval engine (`approval-policy.ts`), and 4-protocol router |
| [`src/shared`](src/shared) | Shared DAG, handoff, verdict scorecard, and approval types |
| [`desktop/src`](desktop/src) | Bilingual (`EN / 中文`) Vue 3 workspace UI (Pixel Office, shareable Verdict PNG card, DAG board, unified Diff, Skill Market & rules manager) |
| [`desktop/electron`](desktop/electron) | Electron desktop shell, OS encrypted credential vault, and Windows installer integration |
| [`experiments/swebench-pro`](experiments/swebench-pro/README.md) | HARD-51 offline evaluation harness, 51-task ledger and cost report |

- **Local data paths** — Shift stores sessions, events and receipts on disk (`SHIFT_DATA_DIR`, `SHIFT_DESKTOP_USER_DATA`, `SHIFT_DESKTOP_CACHE_DIR`). See [MCP data flow](#mcp-data-flow-v030) and [SECURITY.md](SECURITY.md).
- **Contributing**: See [CONTRIBUTING.md](CONTRIBUTING.md) and [Issues](https://github.com/chen9965/shift/issues).

## License

MIT-licensed source ([LICENSE](LICENSE)). Bundled fonts, icons, and third-party components retain their respective licenses — see [licenses](licenses) and [scripts/distribution-notices.mjs](scripts/distribution-notices.mjs).
