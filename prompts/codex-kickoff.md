# Codex 启动指令 · M0「第一帧」

## 使用说明（给制作人）

1. 打开 ChatGPT 桌面端，进入 **Codex**，选择「打开本地文件夹」，打开本项目根目录（`AGENTS.md` 所在的文件夹）。
2. 模型选择器里选择 **GPT-6.3 Astra**；推理档位选 **轻度（Light / Low）**；速度保持 **标准（Standard）**，不要开 Fast / Ultrafast。
   - 如果列表里没有 GPT-6.3 Astra：优先选 **GPT-6.2 Sol**（轻度/中），或选择器里可用的最新 Astra 模型，推理档位先选最低档。
   - 任务进行到跨模块疑难、反复调试仍失败时，再把同一对话的推理档位升到 **中（Medium）**；不建议开高 / 极高 / Ultra。
3. 新开一个对话，把下面「复制以下全部内容」里的整段话粘贴进去，发送。
4. Codex 需要你批准命令时：允许读写当前项目文件夹、运行 `npm.cmd install` / `npm.cmd run ...` / `git ...` 即可；不要批准删除项目外文件、提权或安装系统级软件的操作。
5. 等它做完。把它最后一条总结（含 Handoff）复制给评审 AI（例如本项目的 DeepSeek 会话）。

## 复制以下全部内容

```text
你是 Worldloom 项目本轮的唯一实现工程师。当前工作区已经打开，项目规则、规格和状态都在仓库里。请用中文交流。

第一步：按顺序完整阅读以下文件，再动手：
AGENTS.md → docs/SPEC-v0.0.1.md → docs/world-schema-v0.md → docs/WORKFLOW.md → docs/STATUS.md → docs/decisions/0001-browser-webgpu-first.md

第二步：实现 M0「第一帧」，严格以 docs/SPEC-v0.0.1.md 的验收标准为准。核心要求回顾（细则以规格为准）：
- 技术栈：TypeScript strict + 原生 WebGPU/WGSL + Vite + Vitest；运行时零第三方依赖；禁止 Three.js/Babylon 等引擎或渲染库。
- 世界文件：worlds/tower-floor-01.world.json（原创的浮空塔第一层，不含任何第三方作品元素），dev 与 build/preview 两种模式都能加载。
- 自研渲染器：box/plane/cylinder 程序化几何、深度、天空渐变、方向光 + 环境光（线性空间光照、sRGB 输出）、雾、checker/grid 材质图案。
- 自研校验器：严格按 docs/world-schema-v0.md，字段级路径 + 中文错误信息，未知字段报错，一次尽量收集全部错误（上限 50 条）。
- 第一人称飞行相机：点击画面锁定鼠标；WASD/QE/Shift/R；Esc 释放；R 重置到世界文件相机。
- 热重载（仅开发模式）：约每 1 秒轮询世界文件，合法则替换并保持相机不动，非法则显示错误并保留上一份有效世界；首次加载失败显示错误面板与重试按钮。
- 没有 WebGPU 时显示可读中文提示，不能白屏。
- HUD：项目名/世界名、操作提示、错误面板；使用稳定 id 或 data-testid。
- 测试：校验器与数学模块必须有 Vitest 单测；npm.cmd run typecheck / test / build 必须全绿。
- 完成收尾：更新 README.md（准确可照做的快速开始）、CHANGELOG.md、docs/STATUS.md（按 WORKFLOW.md 的 Handoff 格式，验收项逐条标注结果，未验证项如实写明）；本地 git commit（Conventional Commits，如 feat(m0): implement first light runtime）。

工作方式：
- 先跑通最小闭环（窗口/画布 → 加载并校验世界 → 画出第一个实体 → HUD），再逐步补光照、雾、材质、默认世界与打磨；每一步保持可运行。
- 这是 Windows 环境，npm 统一用 npm.cmd。本机有 Node 24 与 Edge；你可以在终端里运行类型检查、单测、构建与本地服务。若你无法实际打开浏览器进行人工验收，务必在 Handoff 里如实写「未人工验证」，不要声称看过画面。
- 不得为本任务新增规格之外的运行依赖；不得修改世界契约（docs/world-schema-v0.md）；不得 push 到远程；不得把示例世界硬编码进代码。
- 遇到真正阻塞（权限、环境、规格自相矛盾）就停下来说明；其他歧义按最小合理方案决定，并写入 docs/decisions 或在 Handoff 里注明。
- 完成后停止，不要主动展开 M1 或规格外的功能。

最后请用不超过 250 字（不含验收清单）向我汇报：改了什么、怎么打开 demo（命令 + 地址）、验证结果、已知问题、建议下一步。并给出完整的 Handoff 段落。
```

## 后续提示词模板（备用）

### 只修一个缺陷

```text
你是 Worldloom 的修复工程师。先读 AGENTS.md → docs/SPEC-v0.0.1.md → docs/STATUS.md 最近一次 Handoff。

制作人/评审发现以下问题（按 P0 阻断、P1 重要、P2 可选标注）：
<粘贴问题清单>

请只修复这些问题，不扩展范围；修复后跑 npm.cmd run typecheck、npm.cmd run test、npm.cmd run build，更新 docs/STATUS.md（新的 Handoff）与 CHANGELOG.md，本地 commit，并逐条说明修复结果。若某项无法复现或无法修复，如实说明。
```

### 新任务卡（每个里程碑开始前由制作人/评审 AI 填好）

```text
任务编号：
目标（一句话）：
验收标准（可测试）：
不要做什么：
相关文件：
模型与档位建议：
```
