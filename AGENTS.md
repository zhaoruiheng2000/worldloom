# AGENTS.md — Worldloom 工程公约（所有 AI 必读）

> 这是本项目唯一的总入口。任何 AI（Codex / Claude / Gemini / DeepSeek / Copilot 等）接手前，必须完整阅读本文件，再按「阅读顺序」读指定文档。
> 人类制作人不写代码，负责提需求、做取舍、面对用户和验收。

## 0. 项目一句话

**Worldloom（织界，暂定工作名）** 是一个开源、AI 原生、数据驱动的 3D 世界运行时：
**世界 = 一份可校验的 JSON 数据；引擎把它变成可交互的画面；AI 可以读写这份数据；人类随时能改，任何 AI 都能接手。**

长期方向（不要在 M0 实现）：让普通人用自然语言创建、编辑、分享可玩世界——开源、可复现、可移交。
当前里程碑：**M0「第一帧」**，见 `docs/SPEC-v0.0.1.md`。

## 1. 阅读顺序（每次开工前）

1. `AGENTS.md`（本文件）
2. `docs/ARCHITECTURE.md` —— 组合架构：主干、能力层、什么才算一颗真螺丝
3. `docs/SPEC-v0.0.1.md` —— 当前里程碑要交付什么、怎么算完成
4. `docs/world-schema-v0.md` —— 世界数据契约（规范性文件）
5. `docs/WORKFLOW.md` —— AI 协作、验收与交接流程
6. `docs/STATUS.md` —— 现在做到哪了、谁在做、下一步是什么
7. `docs/decisions/` —— 已做过的关键决策（ADR）

## 2. 铁律（任何 AI 不得违反）

1. **原创与 IP 防火墙**：核心仓库禁止出现任何第三方作品商标、角色名、设定名、截图或拆包素材。示例世界只能是原创的「浮空塔」等设定。
2. **世界即数据**：所有场景内容来自 `.world.json`；不得把示例场景硬编码进代码（默认空世界与错误提示除外）。
3. **运行时不用 AI**：M0 运行时不调用任何大模型、不发送网络请求（只加载本地世界文件）；仓库里不得出现任何 API Key。
4. **确定性**：同一份世界文件 + 同一相机 = 同一画面。禁止未设种子的随机、禁止用当前时间影响世界内容（FPS 显示除外）。
5. **加载即校验**：世界文件不合格时给出字段级、可读的错误；不得崩溃、不得黑屏；开发模式下保留上一份有效世界。
6. **自研内核**：禁止引入外部游戏引擎或渲染库（Three.js、Babylon.js、PlayCanvas、PixiJS 等）。只用浏览器原生 WebGPU + WGSL；数学库自己写。允许的依赖：`vite`、`typescript`、`vitest`、`@webgpu/types`（均为开发依赖，运行时代码零第三方依赖）。
7. **新增任何运行依赖，或修改 `docs/world-schema-v0.md` 契约**：必须先写 `docs/decisions/` 下的 ADR，并明确标注「需制作人确认」。默认不要做。
8. **如实汇报**：没运行的测试不要说通过；没亲眼验证的界面不要说完成。最终必须更新 `docs/STATUS.md`。
9. **范围纪律**：M0 只做 `docs/SPEC-v0.0.1.md` 里的内容。编辑器、物理、AI 生成、多人、VR、资源导入、音频等一律不做。
10. **不越权**：不 push 到任何远程仓库；不执行删除项目外文件、提权、改系统设置等操作；不提交 `node_modules/`、`dist/`。
11. **组合纪律**：任何新能力必须按 `docs/ARCHITECTURE.md` 接入主干——唯一世界格式、经 WorldStore/命令层修改世界、在主应用里被真实使用；开工前回答「组合四问」。禁止造平行 demo、第二套数据格式或同质化功能。社区只有制作人能做主：制作人只潜水观察，任何 AI 不得代为发帖、联系社区或提交外部 PR/Issue。

## 3. 环境事实

- 工作目录：项目根目录（本文件所在目录）。
- 系统：Windows；Node.js v24.21.0；npm 11.19.0；git 2.55。
- **PowerShell 执行策略会拦截 `npm`（npm.ps1），统一使用 `npm.cmd`**。例如：`npm.cmd install`、`npm.cmd run test`。
- 浏览器：Microsoft Edge（WebGPU 可用）。目标浏览器：Chrome / Edge 最新版。
- 本机没有 Rust/MSVC 工具链；M0 不需要它们。
- 目标机器 GPU：NVIDIA RTX 5060 Laptop（画面流畅性目标 60fps @ 1280×720 合理轻松）。

## 4. 常用命令（M0 实现后须全部可用）

```powershell
npm.cmd install
npm.cmd run dev        # 本地开发，默认 http://localhost:5173
npm.cmd run build      # 产物到 dist/
npm.cmd run preview
npm.cmd run typecheck
npm.cmd run test       # 单测，一次性跑完，不进入 watch
```

## 5. 代码风格（为「任何 AI 都能接手」而设计）

- TypeScript `strict`，ES Modules；函数尽量纯、输入输出显式；避免隐藏全局状态。
- 一个文件只干一件事；尽量控制在 300 行以内，超过就拆。命名说人话，不炫技。
- 数据流单向：`读取文本 → 解析校验 → 得到 World 对象 → 渲染器/相机只读它`。渲染层不得自己改世界数据。
- 错误统一为机器可读结构：`{ code, path, message }`；界面展示 `path: message`，同时 `console.error` 打印完整数组。
- 遍历顺序稳定（按数组顺序），不依赖对象键顺序或时间。
- 纯逻辑（校验、数学）必须有单测；画面/交互按规格里的「人工验收清单」逐条验证。
- 改了契约或命令，同步改文档；做了决策，记 ADR；完成一个任务，记 `CHANGELOG.md` 与 `docs/STATUS.md`。

## 6. 任务生命周期

1. 读 `docs/STATUS.md`，确认当前任务与归属；在 STATUS 里把任务标成「进行中（你的名字）」。
2. 按规格实现最小合理方案；遇到歧义选最小方案，并记录到 `docs/decisions/`（必要时在交接里标注）。
3. 跑验证：`typecheck`、`test`、`build`，再按规格人工验收清单检查（能在浏览器里做就做，做不到就如实说明）。
4. 更新 `docs/STATUS.md`（用 `docs/WORKFLOW.md` 的交接格式）、`CHANGELOG.md`；本地 `git commit`（Conventional Commits 风格，如 `feat(m0): ...`）。
5. 向制作人汇报：改了什么、怎么打开、验证结果、已知问题、建议下一步。**不要写空话。**

## 7. 完成定义（DoD）

- [ ] 规格中对应验收项逐条满足（在 STATUS 里逐条标注结果）
- [ ] `npm.cmd run typecheck` 通过
- [ ] `npm.cmd run test` 通过（新增逻辑有测试）
- [ ] `npm.cmd run build` 通过
- [ ] 没有违反第 2 节铁律
- [ ] `README.md` 的快速开始与实际一致
- [ ] `docs/STATUS.md` 已更新；`CHANGELOG.md` 已更新
- [ ] 如实列出未验证项与已知问题

## 8. 交接格式（写入 `docs/STATUS.md` 末尾，并复制进对话回复）

```markdown
## Handoff — <模型/工具名> — <YYYY-MM-DD HH:mm>
- Task: <任务编号与名称>
- Changed: <改动文件/模块，一句话>
- Verified: <运行了哪些命令，结果；人工验收项逐条打勾/说明>
- How to open: <命令 + 地址>
- Known issues / risks: <如实写，没有就写无>
- Next suggested task: <下一个最小任务>
```

## 9. 行为底线

- 不猜测需求要靠猜时，选最保守、最小、可逆的做法，并写进交接。
- 不为了让测试变绿而删除/绕过测试或校验。
- 不覆盖其他 AI 已写好的有效内容；要改先看清现状，再小步修改。
- 不在同一时间与其他 AI 并行改同一任务；一个任务只归一个 AI。
- 有阻塞（缺权限、网络、环境）立即停下说明，不要伪造成功。

## 10. 目录约定（M0 目标形态）

```text
AGENTS.md / CLAUDE.md / GEMINI.md / .github/copilot-instructions.md   # AI 统一入口
README.md / LICENSE / CHANGELOG.md / .gitignore
docs/
  SPEC-v0.0.1.md
  world-schema-v0.md
  WORKFLOW.md
  STATUS.md
  decisions/
  research/ai-world-engine-landscape.md
prompts/codex-kickoff.md
worlds/tower-floor-01.world.json
src/
  main.ts
  world/        # 类型、校验、加载
  engine/       # WebGPU 设备、渲染器、网格、相机、数学、着色器
  app/          # 输入、热重载、HUD
tests/          # 单测（放在 src 旁也可，但须被 test 命令运行）
```

任何与以上约定冲突的做法，先改约定并说明。
