# 项目状态（STATUS）

> 最后更新：2026-12-27 15:22（Asia/Shanghai）· 更新人：DeepSeek（评审）

## 当前里程碑

- **M0「第一帧」** — 规格：`docs/SPEC-v0.0.1.md`
- 状态：**已实现，技术评审通过，待制作人验收**
- 归属：Codex 实现（`73cc2c6`）；DeepSeek 评审（见 `docs/reviews/M0-review-2026-12-27.md`）

## 已完成

- [x] 领域调研：`docs/research/ai-world-engine-landscape.md`
- [x] 方向决策：浏览器优先的 WebGPU 世界运行时（`docs/decisions/0001-browser-webgpu-first.md`）
- [x] AI 协作地基：`AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`.github/copilot-instructions.md`
- [x] 规格与契约：`docs/SPEC-v0.0.1.md`、`docs/world-schema-v0.md`
- [x] 流程与状态：`docs/WORKFLOW.md`、`docs/STATUS.md`
- [x] Codex 启动指令：`prompts/codex-kickoff.md`
- [x] 项目骨架：`README.md`、`LICENSE`（MIT）、`CHANGELOG.md`、`.gitignore`

- [x] M0 运行时、示例、测试与使用说明（Codex）

## 进行中

- 无。

## 下一步（建议）

1. 制作人在浏览器中人工验收（见 `docs/WORKFLOW.md` 第 8 节与评审记录；重点补验真实鼠标转头手感、帧率）。
2. 验收通过后：修 P1 锁文件镜像地址 → 建 GitHub 仓库 → GitHub Pages 部署 demo（需设置 Vite base）。
3. 发布 demo 链接，按调研笔记去 The Seed Discord / RFC 0002 / OriEra Discussions 等打招呼。
4. 由制作人决定 M1 方向（步行碰撞 / 编辑器 / AI 生成层等）。

## 阻塞与风险

- 本机 npm 受 PowerShell 执行策略影响，已约定统一用 `npm.cmd`。
- WebGPU 需要最新版 Chrome / Edge 且启用硬件加速；本机有 Edge 与 RTX 5060，已在 Edge 验证画面和鼠标锁定。
- 项目名 `Worldloom（织界）` 为暂定工作名，最终由制作人决定。
- `package-lock.json` 的 `resolved` 地址指向 npmmirror 镜像，公开推送前应改为官方源并复验（P1，非 M0 功能阻断）。
- dev（PID 21652）与 preview（PID 23160）两个本地服务仍在运行，供制作人验收使用。

## 未验证 / 待制作人确认

- 官方 npm 源首次连接重置，首次安装单次指定 npmmirror，锁文件使用镜像地址，未修改全局配置（公开前需处理）。
- 采用 Vite publicDir 并忽略 worlds 的 HMR，静态几何在换世界时合批。按契约将规格中的版本错误归为 SCHEMA_ERROR，契约未改。
- 评审人未独立验证：真实鼠标移动转头（系统级鼠标输入授权超时；指针锁定本身已确认成功）、帧率测量、无 WebGPU 降级、控制台未捕获异常抓取。详见评审记录第 5 节。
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
