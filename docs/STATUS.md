# 项目状态（STATUS）

> 最后更新：2026-12-27 15:08（Asia/Shanghai）· 更新人：Codex

## 当前里程碑

- **M0「第一帧」** — 规格：`docs/SPEC-v0.0.1.md`
- 状态：**已实现，待评审与制作人验收**
- 归属：Codex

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

1. 评审 AI（DeepSeek / 另一模型）复核代码与验收项。
2. 制作人在浏览器中人工验收（见 `docs/WORKFLOW.md` 第 8 节）。
3. 通过后：建 GitHub 仓库、GitHub Pages 部署 demo，按调研笔记去 The Seed Discord / RFC 0002 打招呼。

## 阻塞与风险

- 本机 npm 受 PowerShell 执行策略影响，已约定统一用 `npm.cmd`。
- WebGPU 需要最新版 Chrome / Edge 且启用硬件加速；本机有 Edge 与 RTX 5060，已在 Edge 验证画面和鼠标锁定。
- 项目名 `Worldloom（织界）` 为暂定工作名，最终由制作人决定。

## 未验证 / 待制作人确认

- 详见末尾交接。官方 npm 源首次连接重置，首次安装单次指定 npmmirror，锁文件使用镜像地址，未修改全局配置。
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
