你是 Worldloom 本轮（M1b）的唯一实现工程师，工作区已切换到项目根目录。请用中文交流。

第一步：按顺序完整阅读：
AGENTS.md → docs/ARCHITECTURE.md → docs/SPEC-m1.md（本轮只做 Part B：M1b，但必须建立在已完成的 M1a 上）→ docs/world-schema-v0.md → docs/WORKFLOW.md → docs/STATUS.md → docs/decisions/0002-composable-architecture.md → docs/reviews/M1a-review-2026-12-27.md → src/edit/*

第二步：严格按 docs/SPEC-m1.md 的 Part B 实现「最小编辑器」：
- 漫游模式保持 M0 行为不变（点击画布指针锁定环顾、Esc、WASD/QE/Shift、R）。
- 新增「编辑世界」模式：右侧面板（实体列表、属性面板、添加/删除、撤销/重做、导出/导入 .world.json、世界名、脏状态、错误区）、左键在画布拾取实体、右键拖动环顾、选中实体在 3D 画面中可见高亮。
- 所有世界修改只能通过 M1a 的 store.dispatch（七条命令）；所有显示只来自 store 快照；不得绕过命令层直接改世界，不得新增第二套数据格式。选中高亮等只是临时视图状态，不写入世界、不影响导出。
- 输入纪律：焦点在 input/textarea/select/contenteditable 时不得触发 WASD/QE/Shift/R；编辑模式不得请求指针锁定。
- 热重载冲突按 SPEC B5：脏时暂停自动载入并显示提示与“载入磁盘版本”按钮；干净时保持 M0 自动更新且相机不动；提示存在期间不自动应用，直到点击按钮或刷新。
- 拾取/放置纯逻辑放进可单测模块（如 src/editor/pick.ts），新增 tests/picking.test.ts 覆盖 SPEC B6 列出的情形。
- 稳定 id / data-testid 按 SPEC B3 提供，便于后续自动化。

必须遵守：
- 不新增任何运行/开发依赖；不引入外部引擎；不改世界契约、vite 配置与世界文件加载路径；运行时零外部网络请求；不 push。
- Windows 环境 npm 一律用 npm.cmd。现有 61 个测试（原 32 + M1a 29）不得删除或弱化，全部继续通过。
- 注意代码质量、可读性与模块边界（编辑器 UI 薄壳、逻辑可纯测）；不要顺手做 SPEC B8 之外的 gizmo、多选、脚本、AI、物理等。
- 遇到真正阻塞或规格矛盾就停下说明；其他歧义按最小合理方案决定并在 Handoff 写明。若你无法实际打开浏览器验证 UI，必须在 Handoff 里如实写“未人工验证”，不得虚构。

收尾（必须）：
1. 运行 npm.cmd run typecheck、npm.cmd run test、npm.cmd run build，全部通过；
2. 更新 README.md（编辑模式操作说明与热重载提示说明）、CHANGELOG.md、docs/STATUS.md（Handoff 格式：M1b 完成待评审；逐条标注 SPEC B7 验收项，未验证项如实写；如何打开）；
3. 本地 git commit，信息用 Conventional Commits，例如 feat(m1b): add minimal editor；不要 push；
4. 最终回复用不超过 250 字汇报改了什么、验证结果、已知问题、下一步，并附完整 Handoff。
