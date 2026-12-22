<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/images/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/images/logo-light.svg" />
    <img src="assets/images/logo-light.svg" alt="Shift" height="48" />
  </picture>
</p>

<p align="center">
  <strong>Shift · 让同一个模型并行修 Bug，再用反例挑出更可靠的补丁</strong><br />
  开源编程 Agent Harness，可从 Claude Code、Codex、终端或本地工作台使用。
</p>

<p align="center">
  <a href="https://github.com/chen9965/shift/releases/tag/v0.3.0"><img src="https://img.shields.io/badge/release-v0.3.0-365ABA?style=flat-square" alt="Release v0.3.0" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1F2937?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Linux%20%7C%20Windows-4B5563?style=flat-square" alt="macOS | Linux | Windows" />
  <a href="#benchmarks"><img src="https://img.shields.io/badge/HARD--51-48%2F51%20reported-16A34A?style=flat-square" alt="SWE-bench Pro HARD-51 94.12%" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="#快速开始">快速开始</a> · <a href="#mcp-and-skills">MCP 与 Skill</a> · <a href="#architecture">独特架构</a> · <a href="#skill-market">Skill 市场</a> · <a href="#benchmarks">实测基准</a>
</p>

**缓存有效期设为 0，重启后却变成了 60 秒。** 两个补丁都能处理未设置和正常值。一个写成 `ttl || 60`，另一个写成 `ttl ?? 60`。只要有人在看补丁前先写下“传入 0 应该得到 0”，差别就出来了。

[Fast 模式](src/server/team-plan.ts)让同一模型分头做三件事。两路分别尝试最小改动和边界保护，第三路只根据需求设计测试。最后，裁判对照测试证据和代码差异给出修复。上面是示例，实际案例见[逐题记录](experiments/swebench-pro/README.md#task-ledger)。

**项目实测** · DeepSeek V4.1 Flash **1017** 在 SWE-bench Pro V2 的 HARD-51 子集通过 **48/51**。每题平均消耗约 **$0.38 的 OpenCode Go 额度**，按 API 标价约 **$0.64**。[查看失败题、成本和复算方法](#benchmarks)

[下载 Windows 版](https://github.com/chen9965/shift/releases/tag/v0.3.0) · [试用 CLI / MCP](#快速开始) · [查看并行调度源码](src/server/teams.ts)

![Shift 并行任务的代码差异审阅](assets/images/ui-diff.png)

---

## 快速开始

**Windows x64** 可直接[下载安装程序](https://github.com/chen9965/shift/releases/download/v0.3.0/Shift-Setup-0.3.0-x64.exe)。打开 Shift，在设置里连接模型，选「对话」或「并行」后输入任务。普通问答不用创建仓库。调用会消耗所选服务商的额度。

**需要操作文件时**再选择目录。独立工作树要求 Git 仓库根目录处在普通分支上、已有提交且没有未提交改动。应用修复前请核对实际改动和测试结果。

**命令行与 Web** 使用以下命令时需要 Node.js 24+。v0.3.0 的 Web 版没有桌面系统凭据库，请使用已登录的客户端或服务商环境变量。

<a id="mcp-and-skills"></a>
### 1. 通过 Skill、MCP 或 CLI 使用

```bash
# 安装标准便携 Skill（自动兼容 30+ 主流编程 Agent）
npx skills add chen9965/shift

# 在当前项目注册 MCP（macOS、Linux 或 WSL）。原生 Windows 请使用下方 JSON。
claude mcp add shift -- npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz mcp

# 一键检测本机 Agent 并安装 Skill / 输出 MCP 配置
npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz setup --install-skills

# 或直接在终端运行 Shift 并行引擎
npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz arena "修复重试退避的边界 bug" --tier fast
```

#### Windows 11 接入 Claude Code

确保 PATH 中有 Node.js 24+ 和 `npx`。将下面的 `shift` 项合并到 `%USERPROFILE%\.claude.json` 顶层的 `mcpServers`，保留其他配置。这会对[所有项目](https://code.claude.com/docs/en/mcp#user-scope)生效，与上面的注册命令二选一。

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

重启 Claude Code，在 PowerShell 运行 `claude mcp get shift`，确认状态为 `Connected`。在 Claude Code 输入 `/mcp`，检查是否有 `shift_connections`、`shift_arena_solve`、`shift_parallel_run` 和 `shift_run_status`。开始任务前可调用 `shift_connections` 查看可用模型。

可复用已登录的原生 CLI，或在启动 Claude Code 的环境中设置服务商密钥。请勿把密钥写入 JSON。[v0.3.0](https://github.com/chen9965/shift/blob/v0.3.0/src/mcp/runtime.ts) 自动识别 `DEEPSEEK_API_KEY`、`OPENROUTER_API_KEY`、`OPENAI_API_KEY`、`ANTHROPIC_API_KEY` 和 `GEMINI_API_KEY`。[当前源码](src/mcp/runtime.ts) 还支持自动识别 `AIMLAPI_API_KEY`。

#### MCP 数据流 (v0.3.0)

- **模型服务商**收到各[子代理](https://github.com/chen9965/shift/blob/v0.3.0/src/server/team-plan.ts)的目标、分工和相关技能指令。请求还可包含上游结果、文件引用或节选、该 Shift 会话的历史消息，以及[工具返回](https://github.com/chen9965/shift/blob/v0.3.0/src/server/api-model.ts)的文件内容、代码差异与测试输出。审核模型还可能收到补丁检查结果和代码片段。
- **MCP 客户端**收到的[运行结果](https://github.com/chen9965/shift/blob/v0.3.0/src/mcp/server.ts)可包含工作目录、摘要、用量和最多四个任务的补丁。客户端可能将这些内容转给自己的模型。调用 `shift_run_status` 时设置 `includeDiff: false` 仅省略该次回复中单列的补丁。
- **本机存储**包括 Git 工作树和会话、事件数据库（Windows 默认路径为 `%APPDATA%\Shift\data\mcp-runtime\shift.sqlite`）。Shift 不会自动上传整个仓库或数据库。请勿在代理可读的文件和日志中保留密钥。下载软件包、使用原生 CLI 和运行测试时可能另有网络请求。

#### 恢复中断的 Arena 任务（当前源码，v0.3.0 尚未包含）

CLI 启动时会在标准错误流打印任务 ID。原进程退出后，使用同一份本地数据运行 `shift arena --resume <runId>`。若首次指定了 `--data-dir`，恢复时传入相同目录。Web 版打开原会话的并行任务，选择「继续未完成的分工」。

仅支持暂停的 Arena Fast 和 Arena。保留已完成的分支、原模型和审批设置，中断的分支从头执行，会继续消耗模型额度。写入任务需要原项目仍在同一提交、工作区干净，且已完成的候选工作树与记录一致。缺少快照的旧任务无法验证。已取消或失败的任务需要单独处理。请勿让多个实例同时使用同一数据目录。

### 2. macOS / Linux / Windows · 一行命令启动本地 Web 工作台（免克隆、免下 Electron）

需要 Node.js 24+ 与 Git，在任意项目目录直接执行即可：

```bash
npx -y https://github.com/chen9965/shift/releases/download/v0.3.0/shift-run-cli-0.3.0.tgz
```

或从源码本地构建启动：

```bash
git clone https://github.com/chen9965/shift.git
cd shift
npm ci
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm --prefix desktop ci
npm run build:web
npm run web -- --workspace /path/to/your-repo
```

启动后自动绑定本机回环地址 `127.0.0.1`、预授权当前代码目录并在默认浏览器打开支持 `EN / 中文` 切换的完整工作台与像素办公室。原生订阅（`claude`、`codex`、`opencode`、`agy`）、Ollama / LM Studio 以及通过环境变量提供的 API 密钥均可开箱即用。支持 `--workspace <目录>`、`--port <端口>` 与 `--no-open`（远程 SSH 转发）。

### 3. Windows x64 · 原生桌面安装包

- **让现有 AI Agent 自动安装**：直接把下面这句话贴给 Claude Code、Codex 或 OpenCode：
  ```text
  阅读 https://github.com/chen9965/shift/blob/main/AGENTS.md，下载最新 GitHub Release 并校验 SHA256SUMS，安装 Shift 并接入我当前的模型。
  ```
- **手动下载安装包**：前往 [GitHub Releases](https://github.com/chen9965/shift/releases) 获取 `Shift-Setup-<版本>-x64.exe`、`Install-Shift.ps1`、`Connect-Shift.ps1` 与 `SHA256SUMS`。

### 4. 从源码启动原生 Electron 桌面版（macOS / Linux / Windows）

```bash
git clone https://github.com/chen9965/shift.git
cd shift
npm ci
npm --prefix desktop ci
npm run build:desktop
npm run desktop
```

桌面版额外提供系统级加密凭据库（DPAPI / Keychain）与托盘提醒。如需构建 Windows NSIS 安装包与验签清单，运行 `npm run package:win`（产物输出至 `desktop/release/<版本>/publish/`）。

---

## 核心优势

<a id="architecture"></a>
### 并行怎么选

| 场景 | 做法 |
| --- | --- |
| 同一个 Bug，有两种合理修法 | `--tier fast` 让两路分别实现，独立测试角色先写验收条件，裁判再检查两个补丁。 |
| 多个补丁都过了现有测试 | `--tier full` 增加第三路实现和差分测试，专门寻找让候选行为不一致的输入。 |
| 多个子任务互相依赖 | 用 MCP 的 `shift_parallel_run` 编排依赖图。就绪的任务可以同时开始，下游按职责接收上游结论和文件记录。 |

[隔离条件](src/server/git.ts)满足时，并发写入可以放到不同的 Git 工作树。合入前请核对代码差异和测试结果。简单的单行修改通常不需要多轮模型调用，优先把并行留给容易遗漏边界条件的任务。

<table>
  <tr>
    <td width="50%"><img src="assets/images/ui-dag.png" alt="并行依赖关系 DAG 看板" /></td>
    <td width="50%"><img src="assets/images/ui-artifact.png" alt="内联交互式 HTML 交付预览" /></td>
  </tr>
  <tr>
    <td align="center"><sub>并行看板 · 实时依赖拓扑与子代理状态</sub></td>
    <td align="center"><sub>对话内直出可交互 HTML 诊断与回归报告</sub></td>
  </tr>
</table>

<a id="skill-market"></a>
### 把行业名人招成 AI 员工 · 内置 Skill 市场

不用每次聊天都手动复制粘贴一堆提示词——Shift 独创了**把 Skill 录用为长期 AI 员工**的机制，并内置完整的 **Skill 市场**：

- **把大佬方法论直接“招进团队”**：每一项 Skill 录用（`Hire`）后都会成为你团队花名册里的一名专属 **AI 员工**，拥有独立像素工牌头像、可自定义岗位名称以及可追溯的真实工作记录。
- **开箱内置行业名人方法论**：默认预置 **Garry Tan（YC CEO · `gstack` 产品评审方法）** 与 **Matt Pocock（TDD 红绿重构方法）**，随时派他们帮你先审产品范围、再按红绿重构交付测试与实现。
- **内置 Skill 市场一键发现与录用**：直接在 Shift 内浏览、搜索并一键录用来自 **skills.sh**、**任意 GitHub 技能仓库** 或 **本地目录** 的专家 Skill，自动锁定 Commit / 内容哈希，更新清晰可控。
- **把多名“专家员工”编进同一个并行团队**：可以直接把产品评审、TDD 专家、业务开发等多名录用员工编入同一张并行 DAG 里协同作战，也可以随时单独委派任意专家。

<table>
  <tr>
    <td width="50%"><img src="assets/images/ui-skill-market.png" alt="内置 Skill 市场：Garry Tan、Matt Pocock 与 Obra 专家技能" /></td>
    <td width="50%"><img src="assets/images/ui-employees.png" alt="已录用的名人员工花名册与 Shift Arena 并行编排配置" /></td>
  </tr>
  <tr>
    <td align="center"><sub>内置 Skill 市场 · 发现、锁定版本并一键招录专家方法论</sub></td>
    <td align="center"><sub>专属 AI 员工花名册 · 像素工牌头像，一键编入并行团队</sub></td>
  </tr>
</table>

### 原生订阅直连与多协议模型池

| 连接方式 | 开箱能力 |
| :--- | :--- |
| **本机原生订阅** | 复用已登录的 Claude Code、Codex、OpenCode 和 Antigravity。可用模型与额度取决于提供商。 |
| **Models.dev 280+ 与四协议网关** | 原生支持 `openai-compatible`、`openai-responses`、`anthropic-messages`、`google-generative`；桌面端凭据存入系统加密库（DPAPI / Keychain），Web 模式读取环境变量，绝不明文落盘。 |
| **本地推理网关** | 零密钥直连 **Ollama**、**LM Studio** 与 **Magpie**。 |
| **多账户故障转移** | 同一模型可编排有序账户池，首字节前遇 `429 / 502 / 503 / 504 / 529` 可切换至下一健康节点，全程记入会话轨迹。 |

### 键盘交互与规则级审批

执行交互与权限引擎在单会话、目标模式、隔离 Worktree 与多 Agent 并行间自动继承：

- **顺手的肌肉记忆**：输入栏 `Shift+Tab` 切换执行 / 只读规划、`Esc` 全层级通用急停、`/` 快捷指令菜单、`Ctrl+N` 继承当前项目目录、跨服务商全局搜模型。
- **只读零打扰 + 前缀一键「始终允许」**：`git status` / `git diff` / `rg` / `docker ps` 等只读检查在所有模式下静默放行；审批弹窗自动提取安全命令前缀（如 `run_command(npm run dev *)`）记住到项目或全局规则。
- **严格 `拦截 > 询问 > 允许` 规则引擎**：支持命令前缀与路径通配符，内置安全包装器剥离与复合命令（`&&` / `|`）逐段校验；拒绝时可附纠偏说明直接回传模型。
- **全模式不可绕过红线**：即便在 `auto` 模式下，`rm -rf`、`git reset --hard`、`git push --force`、`sudo`、**`.env` / 私钥文件写入**以及越界写盘均强制人工确认，并在子进程执行前自动剥离 API Key 环境变量。

<table>
  <tr>
    <td width="50%"><img src="assets/images/ui-connections.png" alt="原生订阅与 280+ API 连接管理" /></td>
    <td width="50%"><img src="assets/images/ui-approval.png" alt="分级审批策略与前缀规则管理" /></td>
  </tr>
  <tr>
    <td align="center"><sub>本机订阅客户端、本地网关与 280+ API 目录</sub></td>
    <td align="center"><sub>分级审批策略与声明式前缀规则（拦截 > 询问 > 允许）</sub></td>
  </tr>
</table>

<details>
<summary>常用快捷键与内置斜杠指令</summary>

| 快捷键 / 指令 | 作用 |
| :--- | :--- |
| `Shift+Tab` | 在输入栏快速切换 **执行任务** / **只读规划** |
| `Ctrl+Shift+A` | 打开审批策略菜单（`逐项确认` / `自动编辑` / `全自动`） |
| `Esc` | 逐层关闭浮层、预览、弹窗、侧栏，运行中作为通用急停 |
| `Ctrl+N` | 新建会话（自动继承当前工作目录） |
| `Ctrl+,` | 打开设置（执行与审批 / 模型与连接） |
| `/plan` · `/goal` · `/swarm` · `/diff` · `/new` | 快速切规划模式、目标模式、并行模式、Diff 视图或新会话 |

</details>

---

<a id="benchmarks"></a>
## HARD-51 评测记录

项目记录了 Shift Arena v5 在 11 个仓库上的一次运行。评测脚本使用独立容器，与日常 CLI 工作树环境有区别。

| 公开记录 | 结果 |
| --- | --- |
| DeepSeek V4.1 Flash **1017** | 48/51 通过（94.12%），失败题为 #7、#18、#48 |
| OpenCode Go 额度折算 | 共 $19.52，含失败题平均每题 $0.38 |
| API 标价估算 | 共 $32.53，含失败题平均每题 $0.64 |

**版本说明** · 这次使用的是 1017。仓库保存的[单 Agent 参考值](experiments/swebench-pro/runner.mjs#L47)为 **45/51（88.24%）**，与 Shift 的 48/51 相差 3 题（5.88 个百分点）。[DeepSeek 于 12 月 14 日发布了 1214](https://api-docs.deepseek.com/updates/)，这里没有 1214 的评测结果。

两种价格对应同一次运行，不相加，均未计入运行容器的费用。Flipt 第 15 题和 Open Library 第 33 题记录了改用候选 C，Navidrome 第 39 题记录了回滚。公开资料没有同条件的单模型逐题对照，无法据此断言并行净增了几题。

在源码根目录执行 `node experiments/swebench-pro/ledger.mjs` 即可离线复算表格。原始补丁和评测日志未随仓库发布。复算只检查表格，独立复评需要重新运行评测。

[提交一个补丁分歧案例](https://github.com/chen9965/shift/issues/new?template=arena-case.md) · [逐题记录和重跑方法](experiments/swebench-pro/README.md) · [评测代码](experiments/swebench-pro/agents.mjs) · [v0.3.0 演示](assets/out/shift-v0.3.0-launch.mp4)

---

## 代码结构与开发

| 路径 | 职责 |
| :--- | :--- |
| [`src/cli.ts`](src/cli.ts) 与 [`src/core/native-ui.ts`](src/core/native-ui.ts) | CLI 入口（`shift` / `shift mcp` / `shift arena` / `shift setup`）、本地 Web 启动与系统目录集成 |
| [`src/mcp`](src/mcp) 与 [`skills/shift-arena`](skills/shift-arena/SKILL.md) | 零依赖 stdio MCP 服务端、无头并行调度运行时与标准 `skills.sh` 便携技能包 |
| [`src/server`](src/server) | 本地编排服务、自适应 Arena 团队调度（`teams.ts` / `team-plan.ts`）、规则审批护栏（`approval-policy.ts`）、四协议模型路由 |
| [`src/shared`](src/shared) | 并行任务拓扑、交接、裁决卡与审批共享类型定义 |
| [`desktop/src`](desktop/src) | 中英双语（`EN / 中文`）Vue 3 工作台前端（像素办公室、可导出 PNG 裁决卡、并行看板、统一 Diff、Skill 市场与规则管理） |
| [`desktop/electron`](desktop/electron) | Electron 桌面壳层、系统加密凭据库集成与 Windows 安装接入 |
| [`experiments/swebench-pro`](experiments/swebench-pro/README.md) | HARD-51 离线评测脚本、51 题记录与成本报告 |

- **本机存储路径**可通过 `SHIFT_DATA_DIR`、`SHIFT_DESKTOP_USER_DATA`、`SHIFT_DESKTOP_CACHE_DIR` 指定。详见 [MCP 数据流](#mcp-数据流-v030) 和 [SECURITY.md](SECURITY.md)。
- **参与贡献**：欢迎查阅 [CONTRIBUTING.md](CONTRIBUTING.md) 或通过 [Issues](https://github.com/chen9965/shift/issues) 反馈问题与复现结果。

## 许可证

Shift 源码采用 **MIT 许可证**（[LICENSE](LICENSE)）。随包分发的字体、图标与第三方组件保留各自许可，详见 [licenses](licenses) 与 [scripts/distribution-notices.mjs](scripts/distribution-notices.mjs)。
