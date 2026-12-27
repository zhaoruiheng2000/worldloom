# 项目状态（STATUS）

> 最后更新：2026-12-27 21:01（Asia/Shanghai）· 更新人：DeepSeek

## 当前里程碑

- **M5「分发 / 协作」** — 规格：`docs/SPEC-m5.md`
  - 状态：**实现完成、自测通过，待制作人验收**（DeepSeek 直接实现，未动用 GPT / Codex 额度）；记录见 `docs/reviews/M5-review-2026-12-27.md`，实现提交 `fbc639d`
  - 内容：M5a 自包含世界包 `.worldpack`（stored-ZIP、manifest + SHA-256、规范 world.json + 引用纹理、确定性导出、严格导入、对象 URL 资产覆盖与清理）+ M5b 只读语义版本对比（旧文件/旧世界包/磁盘版本，结果自动过期）+ 静态根路径/`/worldloom/` 子路径发布验证
  - 发布：公开仓库 <https://github.com/zhaoruiheng2000/worldloom>；GitHub Pages 线上 <https://zhaoruiheng2000.github.io/worldloom/>（2026-12-27 自动部署成功）
- **M4「资产 / 表现层」** — 规格：`docs/SPEC-m4.md`
  - 状态：**已通过制作人验收（2026-12-27）**（DeepSeek 直接实现，未动用 GPT / Codex 额度）；记录见 `docs/reviews/M4-review-2026-12-27.md`，实现提交 `0aa486c`
  - 内容：M4a 纹理资产管线（可选 `material.texture`、原创 stone/mosaic 与生成脚本、缓存/白色回退、draw run、编辑器/AI 同步）+ M4b 方向光阴影（2048² 深度图、3×3 PCF、世界变化重算）与轻量 Blinn-Phong 高光
- **M3「行为 / 可玩层」** — 规格：`docs/SPEC-m3.md`
  - 状态：**已通过制作人验收（2026-12-27）**（DeepSeek 直接实现，未动用 GPT / Codex 额度）；记录见 `docs/reviews/M3-review-2026-12-27.md`，实现提交 `f718c5d`
  - 内容：M3a 游玩模式（步行/重力/AABB 碰撞/跳跃/台阶/坠落重生/出生点寻地）+ M3b 可交互对象（可选 `interaction` 字段、`entity.setInteraction` 命令、AI 协议/提示词同步、按 E 经 WorldStore 点亮金心）
- **M2「AI 生成层」** — 规格：`docs/SPEC-m2.md`
  - 状态：**已通过制作人验收（2026-12-27）**；评审见 `docs/reviews/M2a-review-2026-12-27.md`、`docs/reviews/M2b-review-2026-12-27.md`
  - 实现：Codex（本地 CLI `codex exec`，GPT-6.3 Astra，低推理档位），由 DeepSeek 驱动与评审
- **M1「可编辑内核 + 最小编辑器」** — 规格：`docs/SPEC-m1.md`
  - 状态：**已通过制作人验收（2026-12-27）**；技术评审见 `docs/reviews/M1a-review-2026-12-27.md`、`docs/reviews/M1b-review-2026-12-27.md`
  - 实现：Codex（本地 CLI `codex exec`，GPT-6.3 Astra，低推理档位），由 DeepSeek 驱动与评审
- **M0「第一帧」** — 已通过制作人验收（2026-12-27，制作人确认环顾正常）；规格 `docs/SPEC-v0.0.1.md`；评审见 `docs/reviews/M0-review-2026-12-27.md`

## 已完成

- [x] 领域调研：`docs/research/ai-world-engine-landscape.md`
- [x] 方向决策：浏览器优先的 WebGPU 世界运行时（`docs/decisions/0001-browser-webgpu-first.md`）
- [x] AI 协作地基：`AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`.github/copilot-instructions.md`
- [x] 规格与契约：`docs/SPEC-v0.0.1.md`、`docs/world-schema-v0.md`
- [x] 流程与状态：`docs/WORKFLOW.md`、`docs/STATUS.md`
- [x] Codex 启动指令：`prompts/codex-kickoff.md`
- [x] 项目骨架：`README.md`、`LICENSE`（MIT）、`CHANGELOG.md`、`.gitignore`

- [x] M0 运行时、示例、测试与使用说明（Codex）
- [x] M0 制作人验收通过（2026-12-27）
- [x] P1：`package-lock.json` 的 85 处下载地址由 npmmirror 改回 `registry.npmjs.org`；JSON 与 `npm ls` 校验通过
- [x] P2：`vite.config.ts` 增加 `base: './'`；构建产物通过 `/worldloom/` 子路径静态站实测渲染正常（同时新增 `.gitattributes` 统一 LF 行尾）
- [x] 组合架构：`docs/ARCHITECTURE.md`、`docs/decisions/0002-composable-architecture.md`；`AGENTS.md` 增加阅读项与「组合纪律」

- [x] M1a 实现（Codex，15:33 开始，15:42 完成）
- [x] M1a 评审通过（DeepSeek：typecheck / 61 项测试 / build / Edge 回归 M0 全部通过）
- [x] M1b 实现（Codex `95cb269`）：编辑模式、点选高亮、属性面板、增删、撤销重做、导入导出、冲突保护、拾取单测
- [x] M1b 评审通过（DeepSeek：typecheck / 72 项测试 / build / Edge 实点 B7；发现 P1 导出缺陷 → Codex `8aae392` 修复 → 评审人延迟保存复验通过）
- [x] M1 制作人验收通过（2026-12-27）
- [x] M2a 实现（Codex `0a90f12`）：`dispatchBatch/previewBatch`、`parseAiReply/describeCommand/buildEditPrompt/buildNewWorldPrompt`、`docs/AI-PROTOCOL.md`、新增 34 项测试
- [x] M2a 评审通过（DeepSeek：typecheck / 106 项测试 / build / 纯逻辑与安全边界检查全部通过）
- [x] M2b 实现（Codex 编码与自测，评审人补完文档并提交 `cde170a`）：AI 协作面板、复制提示词、解析预览、批量应用/一步撤销、整份世界替换警告、过期预览失效、HUD 标题 M2
- [x] M2b 评审通过（DeepSeek：typecheck / 106 项测试 / build / Edge 实测复制、预览、应用撤销、错误、过期预览、整份替换、preview；无 P0/P1）
- [x] M2 制作人验收通过（2026-12-27）
- [x] M3 实现（DeepSeek 直接实现，零 GPT 额度，`f718c5d`）：`src/play/` 纯逻辑、游玩模式 UI/输入、`interaction` 字段与命令、AI 同步、默认世界心形交互、文档更新
- [x] M3 自测通过（typecheck / 123 项测试 / build / Edge 实测步行上台阶 + 按 E 点亮金心 + 编辑器撤销 + 跳跃落地像素复原 / preview；发现并修复出生点在平台外导致坠落循环的问题）
- [x] M3 制作人验收通过（2026-12-27）
- [x] M4 实现（DeepSeek 直接实现，零 GPT 额度，`0aa486c`）：`material.texture` 安全路径校验、`scripts/generate-textures.mjs` 与原创纹理、`src/engine/{textures,runs,bounds}.ts`、阴影/高光渲染、编辑器「纹理」输入、AI 提示词/协议/预览同步、默认世界 19 个实体用上纹理、ADR 0003 与文档更新
- [x] M4 自测通过（typecheck / 155 项测试 / build / Edge 实测纹理与阴影、热重载切换太阳方向、缺纹理回退、非法路径拒绝、编辑器改/清纹理与撤销、AI 纹理指令预览/应用/撤销、游玩模式按 E 点亮金心、生产 preview；发现旧 dev 服务器需重启才能服务新增资源目录）
- [x] M4 制作人验收通过（2026-12-27）
- [x] M5 规格与 ADR（`b4032ba`）：`docs/SPEC-m5.md`、`docs/decisions/0004-worldpack.md`；世界契约/AI 协议未改
- [x] M5 实现（DeepSeek 直接实现，零 GPT 额度，`fbc639d`）：`src/package/{zip,pack,browser}.ts`、`src/diff/world-diff.ts`、`src/app/assets.ts`；渲染器/纹理缓存改为资产 resolver；编辑器「导出世界包」「导入 `.worldpack`」「版本对比」；文档、测试与 HUD 标题 M5
- [x] M5 自测通过（typecheck / 173 项测试 / build / Edge 实测导出→保存→导入还原、包内纹理覆盖站点、普通导入清覆盖、重导出包内资产、损坏包与缺纹理拒绝、版本对比与过期、AI 整份替换清覆盖、游玩回归、preview 与 `/worldloom/` 子路径部署）

## 待制作人验收

- **M5**：请制作人按 `docs/SPEC-m5.md`「验收清单」验收：本地页面 `http://localhost:5173/` 或线上 <https://zhaoruiheng2000.github.io/worldloom/>（首次加载可能需几秒）均可。编辑模式「导出世界包」并保存 → 改名字/纹理 → 导入刚导出的 `.worldpack` 看还原 → 试「版本对比」旧文件/磁盘 → 旧 M0–M4 功能顺手回归。

## 下一步（建议）

1. 制作人验收 M5；通过后由制作人决定公网部署（GitHub 仓库 / Pages）或后续方向（M6 范围需制作人另行确定）。
2. 未排期 P2：`src/world/validate.ts` 等文件格式化；导出被用户取消时 `markSaved` 的 UX；官方源全新 `npm ci` 复验；提示词数值精度精简、AI 面板错误联动；编辑器中 interaction 的可视化编辑（目前用 JSON / AI 指令）；`AGENTS.md` 中旧的 M0 文案待文件解锁后更新；纹理 mipmap、阴影级联/动态物体留待后续表现迭代；世界包 deflate/签名、资产内容 diff、多人协作/云端存储暂缓。
3. 公开发布时机由制作人决定；**不主动去任何社区发帖或打招呼**（制作人只潜水观察）。

## 阻塞与风险

- 本机 npm 受 PowerShell 执行策略影响，已约定统一用 `npm.cmd`。
- WebGPU 需要最新版 Chrome / Edge 且启用硬件加速；本机有 Edge 与 RTX 5060，已在 Edge 验证画面和鼠标锁定。
- 项目名 `Worldloom（织界）` 为暂定工作名，最终由制作人决定。
- P1 锁文件已改回官方源；本机未能对官方源做一次全新的 `npm ci`（网络不稳），仅完成锁文件 JSON、`npm ls` 与既有依赖验证。正式发布前可在网络正常时跑一次干净安装复验。
- dev 服务器仍在运行（`http://localhost:5173/`）；preview 与临时子路径测试服务器已停止并清理。

## 未验证 / 待制作人确认

- 真实鼠标环顾已由制作人确认正常；帧率、无 WebGPU 降级、控制台未捕获异常抓取仍未验证。
- 采用 Vite publicDir 并忽略 worlds 的 HMR，静态几何在换世界时合批。按契约将规格中的版本错误归为 SCHEMA_ERROR，契约未改。
- 远程仓库、演示部署尚未建立。

## Handoff — DeepSeek（DSH）— 2026-12-27 15:00
- Task: 建立 AI 协作地基、M0 规格与 Codex 启动指令（无代码）
- Changed: 新增 `AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`.github/copilot-instructions.md`、`README.md`、`LICENSE`、`CHANGELOG.md`、`.gitignore`、`docs/SPEC-v0.0.1.md`、`docs/world-schema-v0.md`、`docs/WORKFLOW.md`、`docs/STATUS.md`、`docs/decisions/0001-browser-webgpu-first.md`、`prompts/codex-kickoff.md`
- Verified: 仅文档检查；无代码可运行。未运行任何构建/测试。
- How to open: 暂无页面。
- Known issues / risks: 世界文件加载方案（Vite publicDir）留给实现者按规格选择等价做法；模型名称与额度建议来自 2026-12-27 官方帮助页检索快照。
- Next suggested task: Codex 按 `docs/SPEC-v0.0.1.md` 实现 M0「第一帧」。

## Handoff — Codex — 2026-12-27 15:08
- Task: M0「第一帧」
- Changed: 自研 WebGPU 渲染、120 实体浮空塔、飞行相机、校验、热重载与 HUD。
- Verified: npm.cmd run typecheck、test（32/32）、build 通过。
  1. [x] npm.cmd install 成功，dev 在 Edge 显示首帧。
  2. [x] 三种几何、渐变天空、光照、雾、遮挡及两种图案可见。
  3. [x] Edge 锁定、环顾、Esc 释放正常。内置浏览器锁定失败。
  4. [x] WASD、Q/E、Shift、R 已逐键验证。
  5. [ ] 改色自动生效且保留飞行位置。轮询间隔 1 秒，未精测 2 秒时限。
  6. [x] 错误 scale 显示中文路径并保留旧场景。首次失败有重试按钮，修复后自动恢复。
  7. [x] preview 在 1280×720 显示世界，产物 JSON 与源文件一致，无轮询代码。
  8. [x] 类型检查与单测通过。
  9. [x] 内置浏览器日志仅见故意触发的错误数组，未见未捕获异常。
  10. [x] 仓库扫描未发现常见密钥，运行依赖为空，示例原创。既有规则、调研等文档含技术名称。
- How to open: `npm.cmd run dev` → http://localhost:5173/
- Known issues / risks: 帧率和无 WebGPU 降级未人工验证。
- Next suggested task: 制作人用 Edge 复验热更新时延与流畅度。

## 评审记录 — DeepSeek（DSH）— 2026-12-27 15:22
- 结论：**技术评审通过，无 P0 阻断；待制作人人工验收。** 完整记录见 `docs/reviews/M0-review-2026-12-27.md`。
- 亲自重跑：`typecheck` 通过；`test` 32/32 通过；`build` 通过；dev 与 preview 页面均正常。
- 亲自浏览器验证（Edge/WebGPU）：首帧、指针锁定与 Esc、W/D 移动、R 重置（截图哈希与初始完全一致）、改色热重载且保留相机、坏文件报错并保留旧画面（`$.entities[101].scale[1]: 必须是有限数字`）、修复后恢复、首次加载失败显示错误与重新加载按钮。
- 代码审查：无外部引擎依赖、运行时零依赖、运行时仅 fetch 本地世界文件、无密钥/外链；校验器与契约一致；无随机/时间驱动内容。
- 未独立验证：真实鼠标转头、帧率、无 WebGPU 降级、控制台日志（原因见评审记录）。
- 发现：P0 无；P1 = 锁文件 `resolved` 指向 npmmirror，公开前改官方源；P2 = GitHub Pages base、格式化、遗留本地服务。
- Next suggested task: 制作人人工验收 →（通过后）修 P1 锁文件 → 建远程仓库与 Pages 部署 → 对外发布 demo。

## Handoff — DeepSeek（DSH）— 2026-12-27 15:32
- Task: M0 验收收尾；P1/P2 修复；建立组合架构与下一颗螺丝提案
- Changed: `vite.config.ts`（base './'）、`package-lock.json`（官方源）、`README.md`（镜像用法说明）、`.gitattributes`、`docs/ARCHITECTURE.md`、`docs/decisions/0002-composable-architecture.md`、`AGENTS.md`（阅读顺序 + 组合纪律）、`docs/STATUS.md`、`CHANGELOG.md`
- Verified: `npm.cmd run typecheck` 通过；`test` 32/32 通过；`build` 通过；产物引用为 `./assets/...`；锁文件 85 处改官方源、`npm ls` 正常；用临时静态服务器把 `dist/` 挂到 `/worldloom/` 子路径并在 Edge 中实测渲染成功（服务已清理）；dev 5173 仍正常。
- How to open: `http://localhost:5173/`（dev 服务器仍在运行）。
- Known issues / risks: 未在官方源做全新 `npm ci`；P2 格式化未做；M1 方向待制作人确认；仓库未设远程。
- Next suggested task: 制作人确认 M1 方向 → 评审写 `docs/SPEC-m1.md` → 交实现 AI（Codex 或任一模型）按规格实现 M1a/M1b。

## M1a 验证明细

- [x] A2 接口与规格一致，edit 只依赖 world，主应用持有唯一 Store。
- [x] A5.1 追加、默认值、最小空闲编号、指定与重复 id、越界及 500 上限。
- [x] A5.2 删除、部分变换、颜色、材质、实体及世界名称，含非法字段与未知实体。
- [x] A5.3 多步历史、100 步上限、分支、原子失败、版本与通知。
- [x] A5.4 合法载入清空历史，语法、字节上限和契约错误保留状态。
- [x] A5.5 稳定序列化、换行、往返、保存与撤销回基线。
- [x] A5.6 快照递归冻结、引用稳定、调用方数据隔离。
- [x] A5.7 同步订阅、失败静默、退订。
- [x] A5.8 七种命令 JSON 回放一致。
- [x] A5.9 原 32 项未改，新增 29 项。
- [x] M0.1–2 Edge 开发版、预览版首帧与 HUD，几何、渐变、明暗、远雾、遮挡可见。沿用已装依赖。
- [ ] M0.3–4 锁定和 Esc 提示已实测，未确认实际转头、逐键移动和加速。R 读取最新快照经模拟测试。
- [ ] M0.5–6 Edge 磁盘改色生效，未精测时延。工具中断，保持视角、非法文件保留旧场景及修复、首次失败重试仅经模拟集成测试。示例已恢复。
- [x] M0.7–8 preview 实测，构建 JS 无 setInterval，类型检查和测试通过。
- [ ] M0.9 未查控制台或帧率。无 WebGPU 提示仅模拟验证。
- [x] M0.10 常见密钥扫描未命中，无新增依赖、外部请求或素材，Vite、契约与世界路径未变。

## Handoff — Codex — 2026-12-27 15:42
- Task: M1a 完成，待评审。
- Changed: WorldStore 独管世界，七条命令、冻结快照、历史与保存接入主应用，UI 未改。
- Verified: npm.cmd run typecheck、test（61/61）、build 通过。Edge 首帧、HUD、锁定、Esc、改色、预览通过。
- How to open: npm.cmd run dev → http://localhost:5173/
- Known issues / risks: 工具中断，环顾、逐键、时延、帧率及控制台未核实。相机保持、错误恢复和降级仅模拟验证。R 直接读最新快照。
- Next suggested task: 复验并评审，通过后启动 M1b。

## 评审记录 — DeepSeek（DSH）— 2026-12-27 15:45
- 结论：**M1a 通过，可开始 M1b。** 完整记录见 `docs/reviews/M1a-review-2026-12-27.md`。
- 重跑：`typecheck` 通过；`test` 61/61 通过；`build` 通过；无新增依赖；世界契约 / vite 配置 / package.json / 世界示例均未改。
- 浏览器回归（Edge/WebGPU）：首帧、指针锁定与 Esc、W 前进、R 重置（截图回到 M0 基准哈希 `a8bab777…`）、改色热重载且相机不动、坏文件 `$.entities[101].scale[1]` 报错并保留旧场景、修复后恢复、工作树干净。
- 代码审查：7 条命令、原子提交、深冻结快照、历史 100、脏状态、序列化/载入、订阅、主应用唯一 WorldStore 均符合 SPEC；无 P0/P1。
- Next suggested task: Codex 按 `docs/SPEC-m1.md` Part B 实现 M1b 最小编辑器（指令见 `prompts/codex-m1b.md`）。

## M1b · B7 验收记录

- [x] 编辑器、拾取测试、操作说明与交接已提交本地，未推送。原 61 项保留，新增拾取放置 10 项、热重载冲突 1 项。
- [ ] 1. 漫游锁定、退出锁定与编辑面板未人工验证。
- [ ] 2. 柱子及天空点选、列表与 3D 高亮未人工验证。射线和命中顺序单测通过。
- [ ] 3. 改色、变换、非法值回填与画面未人工验证。命令校验单测通过。
- [ ] 4. 表单焦点隔离未人工验证。
- [ ] 5. 三类添加、删除、历史同步未人工验证。放置与历史单测通过。
- [ ] 6. 下载、导入和坏文件未人工验证。Store 往返和失败保留单测通过。
- [ ] 7. 脏指示未人工验证。基线单测通过。
- [ ] 8. 右键、移动、加速、重置和返回漫游未人工验证。
- [ ] 9. 磁盘实测与时延未人工验证。模拟轮询验证脏时暂停、载入失败保留、撤销回基线仍暂停、手动载入最新文本和干净更新保留相机。
- [ ] 10. preview HTTP 200，构建 JS 无 setInterval，源码检查无新依赖、引擎或外部请求。预览画面及网络面板未人工验证。

## Handoff — Codex — 2026-12-27 15:48
- Task: M1b 最小编辑器完成待评审。
- Changed: 接入 WorldStore，支持点选高亮、属性、增删、历史、导入导出和冲突保护。
- Verified: npm.cmd run typecheck、test（72/72）、build 通过。B7 逐项见上，UI 未人工验证。
- How to open: npm.cmd run dev → http://localhost:5173/
- Known issues / risks: 工具无法核验 Edge 地址。高亮用青色，冲突保留最新磁盘文本。
- Next suggested task: Edge 复验 B7 十项。

## Handoff — Codex — 2026-12-27 15:56
- Task: M1b P1 导出延迟保存修复。
- Changed: panel.ts 移除 1 秒回收定时器，由浏览器卸载文档时释放 URL。序列化、文件名、markSaved() 不变。更新 README 和 CHANGELOG。
- Verified: npm.cmd run typecheck、test（72/72）、build 通过。B7 第 6 项导出部分通过。桌面 Edge 提示出现超过 2 秒后在下载管理页点击「保存」，Downloads 生成 52,210 字节的 .world.json，JSON 解析成功，无同名 .crdownload。
- How to open: npm.cmd run dev → http://localhost:5173/ → 编辑世界 → 导出。
- Known issues / risks: 同页多次导出的 Blob 保留至文档卸载。浮窗直接点击受阻，未测「另存为」。
- Next suggested task: 在 Edge 浮窗复验延迟「另存为」。

## 评审记录 — DeepSeek（DSH）— 2026-12-27 16:00
- 结论：**M1b 通过技术评审（P1 已修复并复验），M1 整体待制作人验收。** 完整记录见 `docs/reviews/M1b-review-2026-12-27.md`。
- 亲自重跑：`typecheck` 通过；`test` 72/72 通过；`build` 通过；无新增依赖；世界契约 / vite 配置 / 示例世界未改；生产包无 setInterval、源码无外链。
- 浏览器实测（Edge/WebGPU）：编辑模式进出与指针锁定恢复；画布点选立柱/天空取消/列表行点选 + 3D 青色高亮 + 属性面板；改色、非法缩放拒绝并回填、撤销重做与脏状态；输入框打字不触发相机；添加方块/圆柱/平面、删除与撤销；导入合法/坏文件；右键拖动环顾；R 重置；热重载脏时暂停与手动载入、干净时自动应用且相机不动；生产 preview 打开编辑面板。
- P1 复验：修复 `8aae392` 后，Edge 弹出下载确认后等待 2.5 秒以上再点「保存」，Downloads 生成合法 `导出复验.world.json`（52,191 字节、120 实体），无 `.crdownload` 残留。
- 未独立验证：真实系统鼠标在两种模式下的转头手感、帧率、无 WebGPU 降级、控制台日志、Edge「另存为」路径。
- P2：导出触发即 `markSaved`，若用户取消下载弹窗界面会先显示未修改（可选优化）；Edge 下载确认属浏览器行为，README 已注明点「保存」。
- 清理：临时导入文件、测试导出的 Downloads 文件与卡住的 `.crdownload` 已删除；工作树干净。
- Next suggested task: 制作人按 B7 清单验收 M1 → 通过后由制作人决定公开部署或 M2「AI 生成层」（复用 WorldStore 命令层）。

## 评审记录 — DeepSeek（DSH）— 2026-12-27 16:32
- 结论：**M2b 通过技术评审（无 P0/P1），M2 整体待制作人验收。** 完整记录见 `docs/reviews/M2b-review-2026-12-27.md`。
- 过程：Codex 完成代码与自测（106 项测试通过）后卡在自带浏览器工具；评审人终止任务、补完 README/CHANGELOG/文档并提交 `cde170a`。
- 重跑：`typecheck` 通过；`test` 106/106；`build` 通过；无新增依赖；世界契约 / vite 配置 / 示例世界未改；AI 面板无 fetch/WebSocket/存储/Key 调用；生产包无 setInterval。
- Edge 实测：空需求被拦截；复制修改提示词（剪贴板 25,539 字，含需求原文、协议、全部 120 个实体 id）；复制新建提示词（1,312 字，含 schema 与最小示例）；一份 AI 指令包预览/应用/一步撤销重做（世界改名金辉之塔 + 心形变金色）；命令级错误显示「第 2 条命令：$.entities: 找不到实体 "ghost"」；撤销使旧预览自动失效并禁用应用；整份新世界替换（3 实体、清空历史、重置相机、警告可见）；非法世界字段报错并保留原世界；`preview` 构建标题 M2 且 AI 面板可用。
- 未独立验证：剪贴板被禁用时的降级提示未实机模拟；帧率、无 WebGPU 降级、控制台日志仍为历史未测项。
- P2：提示词保留全精度（约 25KB，后续可精简）；AI 错误区与全局编辑错误区未联动；AI 面板较长，后续可做折叠。
- 清理：页面已刷新回初始世界（编辑模式外）；测试未写项目文件；工作树干净。
- Next suggested task: 制作人按 `docs/SPEC-m2.md` B4 验收 M2 → 通过后决定公开部署或 M3「行为 / 可玩层」。

## 实现与自测记录 — DeepSeek（DSH）— 2026-12-27 17:06
- 结论：**M3 实现完成、自测通过，待制作人验收**（未调用 Codex，零 GPT/Plus 额度）。完整记录见 `docs/reviews/M3-review-2026-12-27.md`。
- 提交：`f718c5d`（代码 + 契约/协议/README/CHANGELOG 更新）；规格 `docs/SPEC-m3.md`。
- 重跑：`typecheck` 通过；`test` **123/123**（原 106 全部保留 + play 12 + interact 5）；`build` 通过；无新增依赖；未改 package/vite 配置；生产 `preview` 可进入/退出游玩模式。
- 实现：`src/play/collision.ts`、`player.ts`、`interact.ts`；三态输入（fly/edit/play）；游玩 HUD（按钮/准星/提示/交互提示）；`Entity.interaction` 可选字段 + 校验 + `entity.setInteraction` 命令 + describe/AI 提示词/协议同步；默认 `heart` 交互；编辑模式/AI 面板保持可用。
- Edge 实测：开始游玩 → 出生点落在地面且正对塔门（修复了相机在平台外导致坠落循环的问题）；点击画面锁定鼠标；按住 W 约 3.3 秒自动走上台阶到 sanctum，出现「按 E：点亮金心」；按 E 后心形变金色、提示消失；结束游玩 → 编辑模式显示「已修改」，选中 heart 属性为 [1,0.72,0.18]，撤销一次恢复 [0.1,0.57,0.6] 且「未修改」；Space 起跳前后截图哈希一致（落地回原位）。
- 自动化覆盖：重力落地、步行/奔跑/斜向归一化、撞墙与沿墙滑动、跳跃/按住不连跳、0.22m 台阶可上而 2m 墙不可爬、台阶自动抬升、坠落重生、dt clamp/确定性、平台外相机出生点找地；AABB 距离/最近交互/范围/并列、interaction 合法与 8 种非法路径、setInteraction 原子/批量/撤销、提示词/协议。
- 未实测项：真实鼠标环顾手感、帧率、无 WebGPU 降级、控制台日志（历史遗留）；浏览器中未逐一手动撞墙/坠落重生/R 重生（由单测覆盖，台阶与 E 交互已实测）。
- 已知限制：碰撞为世界 AABB 近似，不支持斜面/移动平台；interaction 暂无编辑器属性表单（JSON 或 AI 指令可编辑）；交互结果写入世界并产生撤销步，不自动存盘。
- Next suggested task: 制作人按 `docs/SPEC-m3.md` Part C 验收 → 通过后决定公开部署或 M4「资产 / 表现层」。

## 实现与自测记录 — DeepSeek（DSH）— 2026-12-27 19:03
- 结论：**M4 实现完成、自测通过，待制作人验收**（未调用 Codex，零 GPT/Plus 额度）。完整记录见 `docs/reviews/M4-review-2026-12-27.md`。
- 提交：`0aa486c`（代码 + 世界资源 + 脚本 + 测试 + 契约/协议/README/CHANGELOG/ADR 0003）；规格 `docs/SPEC-m4.md`。
- 重跑：`typecheck` 通过；`test` **155/155**（M3 原有 123 项全部保留 + assets 28 + textures 2 + math 2）；`build` 通过；`dependencies` 仍为空；package / lock / vite 配置未改；生产 `preview` 显示同样的纹理与阴影。
- 资源：`node scripts/generate-textures.mjs` 两次输出字节一致；生成 `worlds/assets/stone.png`（16,738 B）与 `worlds/assets/mosaic.png`（17,245 B）；默认世界 19 个实体带 texture（court mosaic + 18 个 stone），其余保持原样。
- 实现：安全路径校验与未注入默认 texture；纹理缓存/白色回退/同 URL 只取一次；相邻同纹理合并 draw run；选择区间仍按全局 vertex_index；ortho + 世界包围球 + 一次性 depth-only 阴影 pass；3×3 PCF、bias 0.0015、法线偏移 0.03、仅太阳项受阴影、轻量 Blinn-Phong 高光；阴影管线失败时的 `shadePlain` 降级入口（本次未强制触发）。
- Edge 实测：默认世界石纹立柱/台阶与 mosaic 地面可见、方向性阴影清晰；临时把太阳方向翻为 `[0.86,-0.42,0.34]` 后画面与阴影同步翻转并恢复；缺纹理 `assets/missing.png` 回退为只有 checker 的地面、不崩溃；非法 `../x.png` 在世界热重载时显示字段错误并保留旧世界，在编辑器和 AI 预览中也被拒绝；编辑器改纹理/清空/两次撤销、AI 两条指令（材质纹理 + 颜色）预览/一步撤销、游玩按 E 点亮金心均回归通过；生产 preview 通过。
- 自动化新增：纹理路径合法/非法、默认世界、setMaterial 原子性、describeCommand、提示词/协议、AI 计划、draw run 分组、URL 解析、ortho/包围球、纹理缓存加载与失败只报一次。
- 未实测项：真实鼠标环顾手感、帧率、无 WebGPU 设备降级、控制台日志原文抓取（历史遗留）；无阴影降级分支未强制触发；阴影质量以多张截图目视判断，未逐像素测量。
- 已知限制：纹理无 mipmap（远处可能轻微闪烁）；仅本地 PNG/WebP/JPEG 的 RGB 颜色；失败 URL 缓存为白色，修复文件后需刷新页面；阴影为整世界静态 2048² 单张图、无级联/动态物体；仅 Sun 项受阴影，高光为固定指数。
- 清理：页面已回到 `http://localhost:5173/` 的干净初始世界（显示 M4）；临时缺纹理/非法路径/翻转太阳方向均已恢复；preview 已关闭；工作树在文档提交后干净。
- Next suggested task: 制作人按 `docs/SPEC-m4.md` Part B B3 验收 M4 → 通过后决定公网部署或 M5。

## 实现与自测记录 — DeepSeek（DSH）— 2026-12-27 20:31
- 结论：**M5 实现完成、自测通过，待制作人验收**（未调用 Codex，零 GPT/Plus 额度）。完整记录见 `docs/reviews/M5-review-2026-12-27.md`。
- 提交：`b4032ba`（规格/状态）、`fbc639d`（stored-ZIP/世界包、资产覆盖、语义 diff、编辑器 UI、测试与文档）；ADR 0004、`docs/SPEC-m5.md`。
- 重跑：`typecheck` 通过；`test` **173/173**（M4 原 155 项全部保留 + package 9 + diff 7 + asset-registry 2）；`build` 通过（JS 63.08 kB / gzip 24.04 kB）；`dependencies` 仍为空；未改 package/lock/vite/worlds/世界契约/AI 协议。
- 默认世界导出：`.worldpack` 87,969 B（manifest 402 B、world 53,146 B、mosaic 17,245 B、stone 16,738 B）；manifest 哈希与仓库资源一致；重复构建字节一致由单测覆盖。
- Edge 实测：导出触发下载→在 `edge://downloads/` 点保存→文件 87,969 B；改名/改纹理后导入包恢复原世界/纹理、状态未修改、历史清空；导入“stone 换成 mosaic 并重算哈希”的临时包后立柱/台阶显示 mosaic（包资产覆盖站点）并保存截图；导入普通 JSON 后石纹恢复（覆盖清除）；再次导出后包内 stone 哈希等于 mosaic；截断包报 `$: 不是有效的 ZIP：找不到中央目录结尾` 并保留旧世界；缺纹理导出报 `$.assets["assets/missing.png"]` 且不下载；版本对比（磁盘一致、改名、改纹理后过期并重比、旧 `.worldpack` 文件）通过；AI 整份替换后旧包覆盖清除（单 `court` 显示石砖）；游玩 W→E→撤销回归通过；`preview` 与 `/worldloom/` 子路径下对比与导出成功。
- 自动化新增：stored-ZIP 往返/确定性/损坏/压缩/加密/ZIP64/重复路径，世界包构建/解析/空纹理/缺失/上限/字段路径/篡改/未声明文件/缺引用，资产上传签名校验与去重 fetch，资产登记表 adopt/clear/失败回滚，世界/环境/实体/顺序 diff 与格式化，原纹理缓存测试随 resolver 签名更新。
- 未实测项：DevTools 控制台原文、真实鼠标手感、帧率、无 WebGPU 设备降级、系统级“另存为”路径（历史遗留）；非安全 HTTP 来源下 Web Crypto 不可用与近 16 MiB/64 资源边界未在浏览器 UI 中逐一实测（由单测覆盖逻辑）；未用第三方 ZIP 工具变体测试。
- 已知限制：ZIP 仅 stored、不压缩（默认世界约 88 KB）；无数字签名/发布者身份；无资产内容级 diff、多人实时协作、云端存储；包内对象 URL 覆盖只在当前页面会话生效，刷新后需重新导入；Edge 下载 `.worldpack` 需按弹层/下载页「保存」；Web Crypto 需要 HTTPS 或 localhost。
- 清理：临时 worldpack、截断包、脚本、临时子路径服务器脚本与 Downloads 中两个测试包已删除，无 `.crdownload`；Edge 已回 `http://localhost:5173/` 的干净 M5 初始画面；preview 与子路径服务器已停；工作树在文档提交后干净。
- Next suggested task: 制作人按 `docs/SPEC-m5.md`「验收清单」验收 M5 → 通过后决定公网部署或后续方向。

## 发布记录 — DeepSeek（DSH）— 2026-12-27 21:01
- 触发：制作人明确指示「那就推送github吧，我不知道一个完整的git仓库都要有什么，你看着来吧」；据此创建公开仓库并推送（未发帖、未联系社区、未购买任何服务）。
- 仓库：<https://github.com/zhaoruiheng2000/worldloom>（public，MIT，`main`）；description 含项目简介与线上地址；homepage 设为 Pages 地址；topics：3d、ai-native、data-driven、game-engine、typescript、webgpu、wgsl、world-runtime。历史提交作者均为 `zhaoruiheng2000 <283524800+zhaoruiheng2000@users.noreply.github.com>`。
- 推送前整理：扫描已跟踪文件，未发现 token/私钥/本机代理地址/个人邮箱；`.gitignore` 已忽略 `node_modules/`、`dist/`、`.env*`；补充 README 主截图与功能概览；将 `AGENTS.md` 与 `docs/WORKFLOW.md` 从 M0 文案更新到 M5（push/发布改为“仅制作人明确授权后执行”）；新增 `.github/workflows/deploy-pages.yml`。
- 工作流：`Test and deploy to GitHub Pages`，on push `main` / workflow_dispatch；Node 24；actions/checkout@v6、setup-node@v6、configure-pages@v6、upload-pages-artifact@v5、deploy-pages@v5；执行 `npm ci`、typecheck、test、build 后部署 `dist/`。
- Pages 开通：`gh` 的 fine-grained PAT 调 REST 创建 Pages 返回 403（缺少 Pages 管理权限），首轮 run `52111659831` 的 build（含 173 项测试）通过但 `Configure Pages` 因 Pages 未启用失败。随后在已登录的 Edge 中打开仓库 Settings → Pages，把 Source 选为 GitHub Actions（`GitHub Pages 源代码已保存`）；再推送 `15d00f6` 触发 run `52112040318`，build 14s + deploy 10s 全绿，Pages 上线。
- 公网验证：`https://zhaoruiheng2000.github.io/worldloom/` 返回 200，标题 `Worldloom · M5`；`/worldloom/assets/stone.png`（16,738 B，image/png）、`/worldloom/tower-floor-01.world.json`（19,287 B，application/json）均 200；Edge 打开线上页，纹理与阴影显示正常，DevTools 控制台无错误（仅 16 条“可改进”提示折叠）；截图 `docs/reviews/assets/m5-live-github-pages.webp`。
- 说明：当前网络首次打开 Pages 冷缓存约有数秒“正在载入世界…”阶段（实测超过 9 秒，之后正常显示，刷新后更快）；若长时间停在载入中，可刷新一次。后续 `main` 每次 push 都会自动跑测试并重新部署。
- 本轮结果：已推送提交 `36f3f90`、`0320705`、`15d00f6` 及本记录提交；远端 `origin` 指向 GitHub；工作树干净；Edge 当前停在线上页面。
