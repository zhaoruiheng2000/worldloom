你是 Worldloom 本轮（M2a）的唯一实现工程师，工作区已切换到项目根目录。请用中文交流。

第一步：按顺序完整阅读：
AGENTS.md → docs/ARCHITECTURE.md → docs/SPEC-m2.md（本轮只做 Part A：M2a，不做 Part B 的 UI）→ docs/world-schema-v0.md → docs/WORKFLOW.md → docs/STATUS.md → docs/decisions/0002-composable-architecture.md → src/edit/* → src/world/*

第二步：严格按 docs/SPEC-m2.md 的 Part A 实现：
1. WorldStore 增加 `dispatchBatch(commands)` 与 `previewBatch(commands)`，公开类型与语义完全按 SPEC A1（空/非数组/超 200 条 → failedIndex -1；顺序执行、原子失败、整个批次只占一步撤销/重做、revision 只 +1、通知一次；预览不改任何状态）。
2. 新增纯逻辑 `src/ai/`：`parseAiReply`、`describeCommand`、`buildEditPrompt`、`buildNewWorldPrompt`，公开类型与行为按 SPEC A2（接受纯 JSON 或整个回复是单个 Markdown 围栏；计划信封严格；完整世界走现有 WorldCore validate；describeCommand 对任何畸形输入都不抛异常；edit prompt 含用户需求 + 全部实体 id + 全部命令规则与示例；new prompt 含完整 schema 摘要 + 最小示例；同输入同输出）。
3. 新增 `docs/AI-PROTOCOL.md`，与实现一致；README 简短补充；CHANGELOG；STATUS 交接。
4. 新增充分单测（tests/batch.test.ts、tests/ai-protocol.test.ts、tests/ai-prompt.test.ts 或等价），现有 72 项测试不得删改弱化、全部继续通过。

硬约束：
- 不给主应用添加任何 UI（Part B 不做）；不改世界契约、vite 配置、世界示例；不新增任何依赖；不 push。
- 纯逻辑模块（src/edit、src/ai）不得 import DOM/WebGPU，不得调用网络、模型、剪贴板、localStorage；仓库中不得出现任何 API Key 或外部 URL 调用；提示词不得包含任何第三方 IP 内容。
- 这是 Windows 环境，npm 一律用 npm.cmd；先做核心逻辑与测试，保持每步可运行。
- 遇到真正阻塞或规格矛盾就停下说明；其他歧义按最小合理方案决定并在 Handoff 里写明。若无法运行某些验证，如实写明，不得虚构。

收尾（必须）：
1. 运行 `npm.cmd run typecheck`、`npm.cmd run test`、`npm.cmd run build`，全部通过；
2. 更新 `CHANGELOG.md`、`docs/STATUS.md`（WORKFLOW 的 Handoff 格式：写明 M2a 完成、M2b 待评审后开始、逐条验证结果、未验证项、如何打开）；
3. 本地 git commit（如 `feat(m2a): add atomic command batches and AI plan protocol`），不 push；
4. 最终回复不超过 250 字汇报改动、验证结果、已知问题、下一步，并附完整 Handoff。
