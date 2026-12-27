# AI 协作与交接流程

## 1. 角色

| 角色 | 谁 | 负责 |
|---|---|---|
| 制作人 | 人类（项目发起人） | 提需求、做取舍、验收、面对用户、决定方向；**不写代码** |
| 实现工程师 | 任意 AI（本轮 Codex） | 按规格实现、自测、提交、交接 |
| 评审 / 接管者 | 另一个 AI（可以是 DeepSeek / Claude / Gemini 等） | 审代码、跑验证清单、提出修复任务，或直接修 |

一个任务同一时间只归一个 AI。多个 AI 不要并行改同一批文件。

## 2. 任务从哪来

1. 制作人给出目标（或直接认可 `docs/STATUS.md` 的「Next suggested task」）。
2. 接手 AI 先按 `AGENTS.md` 的阅读顺序读文档。
3. 接手 AI 在 `docs/STATUS.md` 把对应任务标为「进行中 — <模型/工具名> — <时间>」。
4. 完成后按「交接格式」写回 `docs/STATUS.md`，更新 `CHANGELOG.md`，并本地 commit。

## 3. 任务颗粒度（为了省额度）

- 一个任务 ≤ 一个里程碑的一个可验收切片；能在一个对话里跑完。
- 每个任务开始前，制作人或上一个 AI 已经在 `docs/STATUS.md` 写好任务说明；实现 AI 不需要重新猜需求。
- 模型思考档位：**默认 轻度 / Low**；遇到跨模块疑难、反复修不好的 bug 再升 **中 / Medium**；**不建议** 高 / 极高 / Ultra（费额度，收益不稳定）。
- 一个对话只做一件事；换任务就开新对话，并把 `docs/STATUS.md` 指给它。
- 不要把大段报错、整个文件内容贴进对话；把文件路径和命令交给 AI 自己去看。

## 4. 完成定义（DoD）

- 规格（`docs/SPEC-v0.0.1.md` 或当前任务）验收项逐条满足并在 STATUS 中标注结果
- `npm.cmd run typecheck`、`npm.cmd run test`、`npm.cmd run build` 通过
- 不违反 `AGENTS.md` 铁律
- `README.md` 与实际一致
- `CHANGELOG.md`、`docs/STATUS.md` 已更新，代码已本地 commit
- 未验证项如实写明

## 5. 评审怎么进行（建议流程）

1. 实现 AI 结束后，制作人把它的「最终总结 + Handoff」复制给评审 AI（或让评审 AI 直接读仓库文件）。
2. 评审 AI 按顺序做：
   - 读 `AGENTS.md`、规格、`docs/STATUS.md`
   - `git log --oneline -5`、`git show --stat HEAD`，看改了什么
   - 自己跑 `npm.cmd run typecheck` / `test` / `build`（能跑浏览器验证最好）
   - 按规格「人工验收清单」逐条检查，到源码里对照铁律（是否引了外部引擎、是否有硬编码场景、是否确定性）
3. 评审结论只有三种：
   - **通过**：更新 STATUS 为「待制作人验收」；
   - **需修复**：列出带字段/文件路径的缺陷清单（P0 阻断 / P1 重要 / P2 可选），交回实现 AI 或评审 AI 自己修；
   - **阻塞**：写清原因。
4. 制作人在浏览器里按清单点一遍，打勾，才进入下一里程碑。

## 6. 交接格式（STATUS 末尾必须包含）

```markdown
## Handoff — <模型/工具名> — <YYYY-MM-DD HH:mm>
- Task: <任务编号与名称>
- Changed: <改动文件/模块，一句话>
- Verified: <运行了哪些命令，结果；人工验收项逐条打勾/说明>
- How to open: <命令 + 地址>
- Known issues / risks: <如实写，没有就写无>
- Next suggested task: <下一个最小任务>
```

## 7. 多 AI 协作细则

- 任何 AI 可以接手，但先读文档、先看 `git status` / `git log`，不要重写别人的有效工作。
- 契约（`docs/world-schema-v0.md`）和铁律（`AGENTS.md`）的修改必须走 ADR，并在 STATUS 里标注「需制作人确认」。
- 决策记录写在 `docs/decisions/NNNN-短横线标题.md`，包含：背景、选项、决定、后果、状态。
- commit 信息用 Conventional Commits：`feat(m0): ...`、`fix(m0): ...`、`docs: ...`、`test: ...`、`chore: ...`。
- 不 push、不建远程仓库、不改制作人的账号设置；发布由制作人决定。
- 遇到权限/网络/环境阻塞：停下来说明，不要绕过安全边界，不要伪造验证结果。

## 8. 给制作人的「人话版」验收口令（M0）

Codex 说完成后，你只需要做这几步（不用看代码）：

1. 让 Codex 执行 `npm.cmd run dev`，打开它给你的本地地址（通常是 `http://localhost:5173`）。
2. 看：有没有一座浮空塔（有地板、柱子、台阶、远景、天空是渐变而不是纯黑）。
3. 点一下画面，晃动鼠标看能不能转头；按 W/A/S/D/Q/E/Shift 走来走去；按 R 回到起点。
4. 让 Codex（或你自己用记事本）打开 `worlds/tower-floor-01.world.json`，把某个 `color` 的数值改一下保存 → 看画面是不是约 2 秒后变了。
5. 故意删掉一个逗号保存 → 看页面是否出现明显的错误列表、画面还在；改回去恢复。
6. 把 Codex 的最终总结（含 Handoff）发给评审 AI，例如我。
