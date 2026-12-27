你是 Worldloom 本轮（M2b）的唯一实现工程师，工作区已切换到项目根目录。请用中文交流。

第一步：按顺序完整阅读：
AGENTS.md → docs/ARCHITECTURE.md → docs/SPEC-m2.md（本轮做 Part B，建立在已完成的 M2a 上）→ docs/AI-PROTOCOL.md → docs/world-schema-v0.md → docs/WORKFLOW.md → docs/STATUS.md → src/ai/* → src/edit/* → src/editor/panel.ts → src/main.ts

第二步：严格按 docs/SPEC-m2.md 的 Part B 实现「AI 协作」面板：
- 在编辑模式右侧 `#editor-panel` 内加入 `#ai-panel` 区域，稳定 id 按 SPEC B2 全部提供：`#ai-request`、`#btn-ai-copy-edit`、`#btn-ai-copy-new`、`#ai-prompt-text`、`#ai-copy-status`、`#ai-reply`、`#btn-ai-preview`、`#ai-errors`、`#ai-preview`、`#btn-ai-apply`、`#ai-apply-status`（`#ai-panel` 容器）。建议新模块 `src/ai/panel.ts`，保持 editor/panel.ts 精简。
- 复制修改/新建提示词：需求为空时提示先填写；生成提示词写入 #ai-prompt-text 并尝试 navigator.clipboard.writeText；失败/不可用给出可手动复制的降级提示，不得有未捕获异常。
- 解析并预览：parseAiReply；计划 → store.previewBatch(commands) 成功显示 summary + N 条命令 + describeCommand 列表，应用按钮「应用 N 条修改（可撤销）」，记录 pending {kind:'plan', commands, revision: store.getRevision()}；失败显示错误（failedIndex>=0 时带「第 N 条命令：」前缀）并清空预览/禁用应用。完整世界 → 预览显示整份新世界与「替换整个世界并清空撤销历史，不可撤销」警告，按钮「替换整个世界（清空历史）」。
- 世界变化/手动编辑使 revision 改变 → 旧预览立即失效（禁用应用按钮、清 pending、预览区提示「世界已变化，请重新解析并预览」）；点击应用时再次核对 revision，绝不应用过期预览。
- 应用：plan → store.dispatchBatch 成功显示「已应用 N 条修改，可用撤销回退」并清空待应用预览/预览/回复/错误；失败显示带 failedIndex 的错误。world → store.load(JSON.stringify(world, null, 2)) 成功清空选择、重置相机（走现有 reset 回调）、状态「已替换整个世界，撤销历史已清空」；失败报错保留世界。
- 面板内不得有任何 API Key/模型地址输入，不调用 fetch/WebSocket/模型，不存 localStorage；唯一外部交互是用户主动复制文本与粘贴 JSON。复制提示词只含当前世界数据与公开协议说明。
- 不影响现有漫游/编辑/热重载冲突/导入导出功能；`#editor-panel` 变长后保持可滚动可用（注意样式一致性）。

硬约束：
- 不新增任何依赖（不加 DOM 测试库）；不改世界契约、vite 配置、世界示例；不 push；运行时零外部网络请求。
- 现有全部测试（72 + M2a 新增）不得删改弱化、全部继续通过；如可行可加预览失效判定的纯逻辑测试（非必须）。
- 这是 Windows 环境，npm 一律用 npm.cmd。若你无法实际打开浏览器验证 UI，必须在 Handoff 里如实写「未人工验证」，不得虚构。
- 不要做 SPEC 之外的 AI 直连 API、模型选择、聊天气泡等；遇到真正阻塞或规格矛盾就停下说明；其他歧义按最小合理方案决定并在 Handoff 写明。

收尾（必须）：
1. 运行 `npm.cmd run typecheck`、`npm.cmd run test`、`npm.cmd run build`，全部通过；
2. 更新 README（按 SPEC B3 增加「用你自己的 AI 改世界（M2）」小节）、CHANGELOG.md、docs/STATUS.md（Handoff 格式，逐条列出 B 验收项结果与未验证项，如何打开）；
3. 本地 git commit（如 `feat(m2b): add bring-your-own-AI collaboration panel`），不 push；
4. 最终回复不超过 250 字汇报改动、验证结果、已知问题、下一步，并附完整 Handoff。
