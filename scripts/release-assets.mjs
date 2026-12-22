import { copyFile, link, mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(await readFile(path.join(root, 'desktop/package.json'), 'utf8'));
const tag = process.argv[2] || process.env.SHIFT_RELEASE_TAG || 'desktop-v' + version + '-preview.1';
if (!/^[\w.-]+$/.test(tag)) throw new Error('Invalid release tag');
const build = path.join(root, 'desktop', 'release', version);
const dir = path.join(build, 'publish');
await mkdir(dir, { recursive: true });
const installer = 'Shift-Setup-' + version + '-x64.exe';
await stat(path.join(build, installer));
const assets = ['AGENTS.md', 'Install-Shift.ps1', 'Connect-Shift.ps1'];
const allowed = new Set([installer, 'shift-run-cli-' + version + '.tgz', ...assets, 'SHA256SUMS', 'release-notes.md']);
for (const entry of await readdir(dir, { withFileTypes: true })) {
  if (!entry.isFile() || !allowed.has(entry.name)) throw new Error('Unexpected entry in publish directory: ' + entry.name);
}
const source = path.join(build, installer), published = path.join(dir, installer);
const from = await stat(source), prior = await stat(published).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (!prior || prior.dev !== from.dev || prior.ino !== from.ino) {
  const staged = path.join(build, '.publish-' + process.pid + '-' + installer);
  try { await link(source, staged); }
  catch (error) {
    if (!['EPERM','ENOTSUP','EXDEV'].includes(error.code)) throw error;
    await copyFile(source, staged);
  }
  await rename(staged, published);
}
for (const name of assets)
  await copyFile(path.join(root, name.endsWith('.ps1') ? 'scripts' : '', name), path.join(dir, name));
const lines = [];
for (const name of [installer, ...assets]) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path.join(dir, name))) hash.update(chunk);
  lines.push(hash.digest('hex') + '  ' + name);
}
await writeFile(path.join(dir, 'SHA256SUMS'), lines.join('\n') + '\n');
const url = 'https://github.com/chen9965/shift/releases/download/' + tag + '/';
const cli = url + 'shift-run-cli-' + version + '.tgz';
const body = [
  '## Shift ' + tag + ' · 并行编程助手',
  '',
  '[下载 Windows x64 安装程序](' + url + installer + ') · [交给编程助手安装](' + url + 'AGENTS.md) · [校验文件](' + url + 'SHA256SUMS)',
  '',
  '首次打开后，在设置中连接一个可用的模型，选择模型并输入任务。对话和只读分析可以直接开始。模型服务可能收费。',
  '',
  '选择「并行」后，可让 Shift 分工，或给成员分别指定模型和技能。想要对比代码改动时，选择 Arena Fast 的两个候选或 Arena 的三个候选。写入候选需要干净的 Git 工作区。先查阅差异和检查记录，再决定是否应用。',
  '',
  '### 这次更新',
  '',
  '- **并行交付**。主会话显示分工进度、结论与待处理项。候选补丁分开保存，标明检查记录和是否已经应用。',
  '- **中断恢复**。打开暂停的 Arena，选择「继续未完成的分工」。命令行可用 `shift arena --resume <runId>`。保留已完成分支，中断步骤重新执行并消耗模型额度。旧版写入任务没有版本记录时无法恢复。',
  '- **模型与技能**。可用连接优先，保留指定模型。技能市场在当前工作区展开，可按累计、趋势和近期热度浏览。',
  '- **社区贡献**。感谢 [@NikolayAIML](https://github.com/NikolayAIML) 在 [PR #5](https://github.com/chen9965/shift/pull/5) 加入 `AIMLAPI_API_KEY` 支持。',
  '',
  '### 已经在用编程助手',
  '',
  '- 安装技能包 `npx skills add chen9965/shift`',
  '- 在 Claude Code 注册本地 MCP 服务 `claude mcp add shift -- npx -y ' + cli + ' mcp`',
  '- 检查本机可接入的客户端 `npx -y ' + cli + ' setup`',
  '',
  '### 在 macOS、Linux 或 Windows 使用 Web 版',
  '',
  '安装 Node.js 24 或更新版本后，运行 `npx -y ' + cli + '`。如果使用 API 密钥，请先在启动服务的环境中设置对应变量。Web 表单只接收变量名。',
  '',
  '[项目主页](https://github.com/chen9965/shift) · [中文使用说明](https://github.com/chen9965/shift/blob/' + tag + '/README.zh-CN.md) · [历史评测方法和成本](https://github.com/chen9965/shift/blob/' + tag + '/experiments/swebench-pro/README.md)',
];
await writeFile(path.join(dir, 'release-notes.md'), body.join('\n') + '\n');
console.log(dir);
