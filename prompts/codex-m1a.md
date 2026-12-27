你是 Worldloom 本轮（M1a）的唯一实现工程师，工作区已切换到项目根目录。请用中文交流。

第一步：按顺序完整阅读：
AGENTS.md → docs/ARCHITECTURE.md → docs/SPEC-m1.md（只做 Part A：M1a）→ docs/world-schema-v0.md → docs/WORKFLOW.md → docs/STATUS.md → docs/decisions/0002-composable-architecture.md

第二步：严格按 docs/SPEC-m1.md 的 Part A 实现「WorldStore 与命令层」，并把主应用改为以 WorldStore 为世界状态的唯一所有者。**不要做 Part B 的编辑器 UI**（侧栏、拾取、按钮等一律不做），页面外观与交互保持 M0 不变。

必须遵守：
- 公开接口名与类型必须与 SPEC 的 A2 一致；所有修改只能经命令与 store；快照深冻结；失败原子、不改状态/历史/通知；撤销/重做上限 100；load 清空历史；serialize 可往返；isDirty/markSaved 语义按 SPEC。
- 主应用行为完全回归 M0：热重载（合法替换、保持相机；非法报错并保留旧世界；首次失败面板+重新加载按钮）、指针锁定与 ESC、WASD/QE/Shift/R、无 WebGPU 提示、HUD。不要改 vite 配置、世界文件加载方式、世界 schema 契约。
- 不新增任何运行依赖或开发依赖；不引入外部引擎；前端运行时仍然只 fetch 本地世界文件；不 push。
- 这是 Windows 环境，npm 一律用 npm.cmd（如 npm.cmd run typecheck）。现有 32 个测试不得删改弱化，全部继续通过；为 store 增加充分单测。
- 先跑通核心逻辑与测试，再改主应用接线；保持每步可运行。遇到真正阻塞或规格矛盾就停下说明；其他歧义按最小合理方案决定并在 Handoff 里写明。

收尾（必须）：
1. 运行 npm.cmd run typecheck、npm.cmd run test、npm.cmd run build，全部通过；
2. 更新 CHANGELOG.md；更新 docs/STATUS.md（按 WORKFLOW.md 的 Handoff 格式：写明 M1a 完成、M1b 待评审后开始、逐条验证结果、未验证项、如何打开）；
3. 本地 git commit，信息用 Conventional Commits，例如 feat(m1a): add WorldStore command layer；不要 push；
4. 最终回复用不超过 250 字汇报改了什么、验证结果、已知问题、下一步，并附完整 Handoff。
