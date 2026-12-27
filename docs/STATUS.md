# 项目状态（STATUS）

> 最后更新：2026-12-27 15:00（Asia/Shanghai）· 更新人：DeepSeek（DSH）

## 当前里程碑

- **M0「第一帧」** — 规格：`docs/SPEC-v0.0.1.md`
- 状态：**待实现（Ready for implementation）**
- 归属：尚未开始；建议由 Codex（GPT-6.3 Astra，轻度/Low）按 `prompts/codex-kickoff.md` 执行

## 已完成

- [x] 领域调研：`docs/research/ai-world-engine-landscape.md`
- [x] 方向决策：浏览器优先的 WebGPU 世界运行时（`docs/decisions/0001-browser-webgpu-first.md`）
- [x] AI 协作地基：`AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`.github/copilot-instructions.md`
- [x] 规格与契约：`docs/SPEC-v0.0.1.md`、`docs/world-schema-v0.md`
- [x] 流程与状态：`docs/WORKFLOW.md`、`docs/STATUS.md`
- [x] Codex 启动指令：`prompts/codex-kickoff.md`
- [x] 项目骨架：`README.md`、`LICENSE`（MIT）、`CHANGELOG.md`、`.gitignore`

## 进行中

- 无。

## 下一步（建议）

1. Codex 实现 M0，完成后按交接格式更新本文件。
2. 评审 AI（DeepSeek / 另一模型）复核代码与验收项。
3. 制作人在浏览器中人工验收（见 `docs/WORKFLOW.md` 第 8 节）。
4. 通过后：建 GitHub 仓库、GitHub Pages 部署 demo，按调研笔记去 The Seed Discord / RFC 0002 打招呼。

## 阻塞与风险

- 本机 npm 受 PowerShell 执行策略影响，已约定统一用 `npm.cmd`。
- WebGPU 需要最新版 Chrome / Edge 且启用硬件加速；本机有 Edge 与 RTX 5060，预期可用，但尚未实测。
- 项目名 `Worldloom（织界）` 为暂定工作名，最终由制作人决定。

## 未验证 / 待制作人确认

- 尚无代码，所有 M0 验收项均未开始验证。
- 远程仓库、演示部署尚未建立。

## Handoff — DeepSeek（DSH）— 2026-12-27 15:00
- Task: 建立 AI 协作地基、M0 规格与 Codex 启动指令（无代码）
- Changed: 新增 `AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`.github/copilot-instructions.md`、`README.md`、`LICENSE`、`CHANGELOG.md`、`.gitignore`、`docs/SPEC-v0.0.1.md`、`docs/world-schema-v0.md`、`docs/WORKFLOW.md`、`docs/STATUS.md`、`docs/decisions/0001-browser-webgpu-first.md`、`prompts/codex-kickoff.md`
- Verified: 仅文档检查；无代码可运行。未运行任何构建/测试。
- How to open: 暂无页面。
- Known issues / risks: 世界文件加载方案（Vite publicDir）留给实现者按规格选择等价做法；模型名称与额度建议来自 2026-12-27 官方帮助页检索快照。
- Next suggested task: Codex 按 `docs/SPEC-v0.0.1.md` 实现 M0「第一帧」。
