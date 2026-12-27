# M2「AI 生成层」规格 · v0.1

> 状态：M2a 待实现（Codex 经本地 CLI）；M2b 待 M2a 评审通过后实施
> 依据：`docs/ARCHITECTURE.md` 第 3、5、6 节；`docs/world-schema-v0.md` 为规范性契约（不得修改）
> 当前里程碑从 M1 提升为 M2。M0/M1 的全部行为与 72 项测试必须回归保持。
>
> **M2 的定位**：Provider-agnostic 的「自带 AI」创作层。应用运行时不调用任何模型、不联网、不保存任何 API Key；用户把提示词复制到任意自己的 AI（ChatGPT / DeepSeek / Claude / 本地模型…），把 AI 的 JSON 回复粘贴回来，Worldloom 用与人类编辑完全相同的校验与命令层来预览、应用、撤销。AI 没有后门。
>
> Part A（M2a）：WorldStore 批量命令 + AI 指令协议/提示词/纯逻辑与测试（不做 UI）。
> Part B（M2b）：编辑模式里的「AI 协作」面板，把 M2a 接到主应用。

---

# Part A · M2a：原子批量命令 + AI 协议与提示词

## A1. WorldStore 新增批量能力

在 `src/edit/index.ts` 公开导出以下类型与 `WorldStore` 方法（名称必须一致）：

```ts
export type BatchOutcome =
  | { ok: true; revision: number; applied: number }
  | { ok: false; errors: WorldError[]; failedIndex: number; revision: number }

export type BatchPreview =
  | { ok: true; world: Readonly<World>; applied: number }
  | { ok: false; errors: WorldError[]; failedIndex: number }

export interface WorldStore {
  // ……原有成员不变……
  dispatchBatch(commands: WorldCommand[]): BatchOutcome
  previewBatch(commands: WorldCommand[]): BatchPreview
}
```

语义：
1. **上限与形状**：`commands` 必须是数组；长度 1..**200**。不是数组/为空/超过 200 → 失败，`failedIndex: -1`，`errors: [{ code: 'SEMANTIC_ERROR', path: '$', message: 中文说明 }]`（dispatchBatch 的 `revision` 为当前值）。
2. **顺序执行**：按数组顺序在候选世界上逐条调用现有的纯逻辑 `apply`；后一条能看到前面命令的结果（例如 `entity.add` 自动生成 `entity-001`，后续命令可修改它）。
3. **原子**：任意第 i 条（0-based）失败 → 整个批次不生效，返回该条命令的 `errors`、`failedIndex: i`、当前 revision；世界、revision、undo/redo 历史、快照引用、订阅者全部不变，不抛未捕获异常。
4. **一次提交**：全部成功 → 最终世界经全量校验（`apply` 已保证）并深冻结；revision **只 +1**；**整个批次只占一步撤销/重做**（撤销栈压入批次前快照一次，重做清空，最多 100 步）；所有订阅者只收到 **一次** `(snapshot, revision)` 通知；返回 `{ ok: true, revision, applied: commands.length }`。
5. **previewBatch**：与 dispatchBatch 相同的校验/执行/错误语义，但**不改变** Store 任何状态（revision、历史、快照引用、通知都不变）；成功返回 `{ ok: true, world: 结果世界, applied }`（world 只读即可，建议同样冻结）；失败返回 `{ ok: false, errors, failedIndex }`。预览要基于当前快照重新计算，不复用缓存。
6. 其余 Store 行为（单命令 dispatch、undo/redo、load、isDirty、markSaved、serialize、subscribe）不变；批次后 `isDirty()` 按现有序列化比较自然工作。

## A2. AI 回复协议（纯逻辑）

新增 `src/ai/`（纯逻辑模块不得 import DOM / WebGPU；不得发起任何网络请求或读取剪贴板/本地存储）。从 `src/ai/index.ts` 导出：

```ts
export type AiPlan = {
  kind: 'worldloom.ai-plan'
  version: 1
  summary?: string
  commands: WorldCommand[]
}
export type AiReply =
  | { kind: 'plan'; plan: AiPlan }
  | { kind: 'world'; world: World }
export type ParseAiResult =
  | { ok: true; reply: AiReply }
  | { ok: false; errors: WorldError[] }

export function parseAiReply(text: string): ParseAiResult
export function describeCommand(command: unknown): string
export function buildEditPrompt(world: Readonly<World>, request: string): string
export function buildNewWorldPrompt(request: string): string
```

### A2.1 `parseAiReply(text)`

AI 的回复只允许两种 JSON 载荷：

**（a）指令包（修改现有世界，首选）**
```json
{
  "kind": "worldloom.ai-plan",
  "version": 1,
  "summary": "可选的一句话说明",
  "commands": [ { "type": "entity.setColor", "id": "heart", "color": [1, 0.6, 0.05] } ]
}
```
- 顶层必须是对象；除 `kind`、`version`、`summary`、`commands` 外不允许其他键（→ `SCHEMA_ERROR`，path `$.<key>`）。
- `version` 必须为整数 `1`（否则 `SCHEMA_ERROR` path `$.version`）。
- `summary` 可选；若提供必须是长度 ≤ 500 的字符串（否则 `SCHEMA_ERROR` path `$.summary`）。
- `commands` 必须是非空数组、长度 ≤ 200；每个元素必须是对象且含字符串 `type`（否则 `SCHEMA_ERROR`，path 到 `$.commands` 或 `$.commands[i]` / `$.commands[i].type`）。**命令字段的详细校验不在解析阶段重复实现**——交给 WorldStore 的 previewBatch/dispatchBatch（由现有 apply + 契约校验返回准确错误）；解析阶段只检查信封与 type 存在。
- 返回 `{ kind: 'plan', plan }`。

**（b）完整世界文档（从零生成/整份替换）**
- 对象自身含 `schemaVersion` 字段时，用 WorldCore 现有 `validate()` 严格校验（默认值、未知字段、范围全部按 `docs/world-schema-v0.md`）。
- 成功 → `{ kind: 'world', world }`；失败 → 原样返回 validate 的 errors。

**解析容错与错误**
- 输入先 `trim()`；允许两种形式：纯 JSON，或**整个回复恰好被一个 Markdown 代码围栏包住**（例如 ```` ```json … ``` ```` 或 ```` ``` … ``` ````，围栏外只有空白）。不要从长篇解释文字里抠 JSON。
- 其余一律失败：
  - 顶层不是对象或 JSON 语法错误 → `PARSE_ERROR`（path `$`，中文说明，可含原错误摘要）；
  - 对象既无合法 `kind` 也无 `schemaVersion` → `SCHEMA_ERROR` path `$`，说明需要 `worldloom.ai-plan` 或完整世界文档；
  - `kind` 存在但不是 `'worldloom.ai-plan'` 且无 `schemaVersion` → `SCHEMA_ERROR` path `$.kind`。
- 任何输入（包括 null、数组、空串、乱码）都不得抛未捕获异常。
- 错误对象沿用 `WorldError = { code, path, message }`；尽量收集信封层的多条错误。

### A2.2 `describeCommand(command: unknown)`

- 给预览列表用的一句中文人类可读描述；对 7 种合法命令输出明确内容（包含实体 id、新颜色/名称/材质/变换字段/primitive 等关键值）。
- 对畸形/未知命令返回可读的「未知命令 / 无效命令」描述，**不得抛异常**（这是 AI 不可信输入）。
- 示例（不要求逐字一致）：`修改实体 west-pillar-2-shaft 的颜色为 [1, 0.1, 0.1]`、`添加 box（id: 自动生成）`、`删除实体 entity-001`。

### A2.3 提示词构建

两个纯函数、同输入同输出、中文：

**`buildEditPrompt(world, request)`** —— 让外部 AI 修改现有世界：
- 必须包含用户需求 `request` 原文；
- 必须说明：只输出一个 JSON 对象、不要 Markdown/解释；协议为 `kind: "worldloom.ai-plan"`、`version: 1`、可选 `summary`、`commands` 数组（1..200 条）；
- 必须列出 7 条命令的精确字段与约束（`entity.add` 的 EntityInit 与默认值、`entity.remove`、`entity.setTransform` 至少给一项且整体替换、`entity.setColor`、`entity.setMaterial` 必须同时给 pattern 与 patternScale、`entity.setName`（字符串或 null）、`meta.setName`），以及 primitives、颜色 0..1、scale > 0、id 规则、最多 500 个实体、未知字段会被拒绝等关键规则；给出至少一个 JSON 示例；
- 必须包含当前世界的足够上下文：`meta.name`、相机 position/target/fov、天空/光照/雾摘要（可读即可），以及**全部实体**的 id（一个都不能少）及其关键属性（name/primitive/position/rotationDegrees/scale/color/material）。数字可四舍五入到约 3 位小数以控制长度；格式自定但必须人类与 AI 可读；
- 提醒 AI：优先修改已有实体、使用世界摘要里真实存在的 id；不要发明不存在的字段/命令；不要输出第三方版权内容。

**`buildNewWorldPrompt(request)`** —— 让外部 AI 从零生成世界：
- 必须包含 `request` 原文；
- 要求只输出一个完整 `.world.json`（符合 `schemaVersion: 0`）的 JSON 对象，不要 Markdown/解释；
- 简要但完整地说明 schema v0 的必填结构与约束：`schemaVersion`、`meta.name`、`sky.topColor/bottomColor`、`lighting.ambient{color,intensity}`、`lighting.sun{direction,color,intensity}`、可选 `fog{color,density}`、`camera{position,target,fovDegrees,near,far}`、`entities[1..500]`（id 正则与唯一、primitive、position/rotationDegrees/scale/color、可选 material{pattern,patternScale}）、颜色 0..1、scale > 0、坐标单位米、+Y 向上、未知字段会被拒绝；
- 附一个最小合法 JSON 示例（与 `docs/world-schema-v0.md` 一致）；
- 提醒原创设定、不要第三方 IP、浮空塔风格示例即可。

## A3. 新增文档 `docs/AI-PROTOCOL.md`

写给「外部 AI 与人类」看的规范性协议说明（中文）：两种回复格式、全部命令、限制、如何拼接提示词、错误与预览语义、AI 只经命令层/世界契约生效、应用不联网不存 Key、整份世界替换会清空历史。与实现保持一致。

## A4. 测试（必须新增并全部通过）

- `tests/batch.test.ts`（或并入 store 测试）：
  - 成功批次：多条命令（含 add 后用新 id 修改）→ revision 只 +1、applied 正确、最终世界正确、通知一次；
  - 撤销一次回到批次前，重做一次回到批次后；分支/redo 清空；与单命令混用；上限 100 步一致；
  - 原子失败：第 i 条失败 → failedIndex=i、errors 来自该命令、世界/revision/历史/通知不变；空数组/非数组/超 200 条 → failedIndex -1 与 SEMANTIC_ERROR；
  - previewBatch 成功返回与 dispatchBatch 结果一致的世界且 Store 完全不变、不通知；失败返回 failedIndex 与 errors；与 dispatchBatch 对同一输入判定一致。
- `tests/ai-protocol.test.ts`：
  - 纯 JSON 计划、带 ```json 围栏计划、带 ``` 围栏计划均解析成功；summary 可选；
  - version 错、未知顶层键、summary 非法、commands 空/非数组/超 200/元素缺 type、非对象输入、乱码、解释文字包裹 JSON → 各自失败且不得抛异常；
  - 完整世界合法/非法（用现有示例与坏字段）→ 走 validate，返回 kind world 或原 errors；
  - describeCommand 对 7 种命令与畸形输入（null、数字、未知 type、缺字段）不抛异常且可读。
- `tests/ai-prompt.test.ts`：
  - 两个 prompt 都包含 request 原文与关键协议关键字；
  - `buildEditPrompt` 包含**全部实体 id**（用 120 实体示例世界）、关键字段规则；同输入两次输出完全一致；
  - `buildNewWorldPrompt` 包含 schema 关键结构、最小示例、仅输出 JSON 的指令；确定性。
- 现有 72 项测试全部保留并通过。

## A5. 交付物与提交

- `src/edit` 扩展、`src/ai/` 纯逻辑、`docs/AI-PROTOCOL.md`、新增测试；
- README 简短补充（M2a 能力说明/协议文档入口）；CHANGELOG；`docs/STATUS.md` 交接（M2a 完成、M2b 待评审后开始，逐条列出验证与未验证项）；
- 本地 git commit（如 `feat(m2a): add atomic command batches and AI plan protocol`）；**不 push**；
- 不新增任何依赖；不改世界契约、vite 配置、既有 UI；不调用网络/模型/剪贴板；不嵌入第三方位作品内容。

---

# Part B · M2b：「AI 协作」面板（M2a 评审通过后实施）

## B1. 目标

在编辑模式右侧面板里增加一个不联网、不存 Key 的「AI 协作」区：复制提示词 → 粘贴外部 AI 的 JSON 回复 → 解析与预览 → 应用为一次可撤销的批量命令（或整份世界替换）。只用 M2a 的 `parseAiReply / describeCommand / previewBatch / dispatchBatch / load`；AI 不得绕过命令层或校验。

## B2. UI（全部位于 `#editor-panel` 内部，随面板滚动；建议单独模块 `src/ai/panel.ts` 保持 `editor/panel.ts` 精简）

稳定 id（必须提供）：
- `#ai-panel`（容器，含标题「AI 协作」与说明：不联网、不存 Key；用你自己的 AI）
- `#ai-request`（textarea 或 input：告诉 AI 你想改什么；placeholder 示例）
- `#btn-ai-copy-edit`（复制修改提示词）、`#btn-ai-copy-new`（复制新建世界提示词）
- `#ai-prompt-text`（readonly textarea，显示本次生成的提示词，便于剪贴板失败时手动复制；初始隐藏或空）
- `#ai-copy-status`（复制结果/提示文本）
- `#ai-reply`（textarea：粘贴 AI 的 JSON 回复）
- `#btn-ai-preview`（解析并预览）
- `#ai-errors`（错误区，pre/可滚动）
- `#ai-preview`（预览区：摘要 + 逐条命令列表，或整份世界摘要与警告）
- `#btn-ai-apply`（应用按钮；仅在有效预览且世界未变化时可用/可见）
- `#ai-apply-status`（应用结果状态文本）

行为：
1. **复制修改提示词**：读取 `#ai-request`（去首尾空白）；为空 → 在 `#ai-copy-status` 提示先填写需求，不生成。否则 `buildEditPrompt(store.getSnapshot(), request)` → 写入 `#ai-prompt-text`（并显示它）→ 尝试 `navigator.clipboard.writeText(prompt)`；成功显示「已复制修改提示词，请粘贴给你的 AI，再把它的 JSON 回复贴到下方」；失败/不可用（含非安全上下文）显示「已生成提示词，请手动复制下方文本」并在状态里说明，**不得抛未捕获异常**。
2. **复制新建世界提示词**：同理用 `buildNewWorldPrompt(request)`；提示语相应区分「新建世界（AI 会返回完整 .world.json）」。
3. **解析并预览**：`parseAiReply(ai-reply.value)`：
   - 失败 → 在 `#ai-errors` 列出 `path: message`，清空预览、禁用/隐藏应用按钮，记录无待应用预览。
   - 计划 → `store.previewBatch(plan.commands)`：
     - 失败 → 错误区列出，规则：`failedIndex >= 0` 时每条前加 `第 ${failedIndex + 1} 条命令：`（只有失败那一条/该步的 errors）；清空预览、禁用应用。
     - 成功 → 预览区显示 `plan.summary`（若有）、`将应用 N 条命令（作为一步撤销）`，以及逐条 `序号. describeCommand(command)`；应用按钮文本为「应用 N 条修改（可撤销）」且可用。记录 `{ kind:'plan', commands, revision: store.getRevision() }` 为待应用预览。
   - 完整世界 → 预览区显示 `整份新世界：<name> · N 个实体` 与醒目警告「应用将替换整个世界并清空撤销历史，不可撤销」；应用按钮文本「替换整个世界（清空历史）」且可用。记录 `{ kind:'world', world, revision }` 为待应用预览。
   - 每次预览开始/失败/应用前都清空 `#ai-errors` 与旧预览状态，避免旧按钮误用；错误信息必须中文可读。
4. **世界变化使预览失效**：任何 Store 提交（订阅回调）或手动编辑使 revision 改变时，旧预览立即失效：禁用应用按钮并清空待应用预览；若预览区仍显示旧内容，替换为提示「世界已变化，请重新解析并预览」。应用点击时还要再次校验 `pending.revision === store.getRevision()`，不等则报同样错误，**绝不应用过期预览**。
5. **应用**：
   - plan → `store.dispatchBatch(commands)`：成功 → `#ai-apply-status` 显示「已应用 N 条修改，可用撤销回退」；清空待应用预览/预览区/回复框/错误区，应用按钮隐藏/禁用；编辑面板其余部分随 Store 自动刷新（一次撤销即可回到应用前）。失败 → 在 `#ai-errors` 显示（带 failedIndex 前缀），清空待应用预览并禁用按钮。
   - world → `store.load(JSON.stringify(world, null, 2))`：成功 → 清空选择、把相机重置到新世界相机（走现有 reset 回调）、状态「已替换整个世界，撤销历史已清空」；清空预览/回复/错误。失败（不应发生，但需处理）→ 显示错误，世界不变。
6. **无网络、无密钥**：面板内不放任何 API Key/模型地址输入，不调用 fetch/WebSocket/模型；唯一外部交互是用户主动复制的文本与粘贴回来的 JSON。复制提示词时包含的只有当前世界数据与公开协议说明。
7. 不影响现有编辑、漫游、热重载冲突、导入导出与 72 项测试。`#editor-panel` 变长后保持可滚动与可用。

## B3. 文档与测试

- README 新增「用你自己的 AI 改世界（M2）」小节：步骤（编辑世界 → 填写需求 → 复制提示词 → 粘贴到任意 AI → 把返回的 JSON 粘回 → 解析预览 → 应用/撤销）、两种回复的区别（指令包可撤销；完整世界替换会清空历史）、应用不联网不存 Key、提示词与回复都只是文本、世界仍受同一契约校验。链接 `docs/AI-PROTOCOL.md`。
- CHANGELOG、docs/STATUS.md（Handoff 格式，逐条列出 B 验收项与未验证项）。
- 纯逻辑测试沿用 M2a；如可行，可增加对「预览失效判定」的纯函数测试（非必须）；不引入 DOM 测试依赖。
- `npm.cmd run typecheck`、`test`（现有全部 + M2a 新增）、`build` 全绿；本地 commit（如 `feat(m2b): add bring-your-own-AI collaboration panel`）；不 push。

## B4. 人工验收清单（评审人与制作人）

1. 编辑模式出现「AI 协作」区，说明不联网、不存 Key；页面没有新增任何对外网络请求（可用 DevTools/Network 或源码检查）。
2. 需求为空点复制 → 提示先填写，不生成；填写需求后点「复制修改提示词」→ `#ai-prompt-text` 出现完整提示词（含需求与全部实体 id），剪贴板有内容（或出现可手动复制的提示词文本与说明）。
3. 把提示词交给外部 AI（ChatGPT/DeepSeek/任意），得到合法 `worldloom.ai-plan` JSON，粘贴进回复框 → 点解析并预览 → 显示摘要与逐条可读命令；`#btn-ai-apply` 变为可用的「应用 N 条修改（可撤销）」。
4. 点击应用 → 世界按命令变化；脏指示变「已修改」；**撤销一次**完全回到应用前；重做一次回到应用后。
5. 粘贴坏 JSON / 错误 version / 未知命令 / 越界颜色 / 不存在的实体 id → 错误区显示具体问题（命令级错误带第几条），预览清空、应用按钮禁用，世界不变。
6. 预览成功后先手动改一处世界（例如改色/添加/撤销）→ 预览立即失效、应用按钮禁用并提示「世界已变化，请重新解析并预览」；重新预览后才可应用。
7. 用「复制新建世界提示词」让 AI 返回完整 `.world.json`（或直接粘贴合法世界文件）→ 预览显示整份替换与清空历史警告 → 应用后世界整体替换（名字/画面/相机更新、历史清空、未修改）；粘贴非法世界 JSON → 显示字段级错误、当前世界不变。
8. 选中的实体在 AI 应用后若被删除/改名仍保持一致（选中消失或保持正确）；预览列表的实体 id 与当前世界一致。
9. 复制失败降级（可模拟禁用 clipboard API）不会崩溃，提示手动复制。**可选**：不做强制要求。
10. `build` 后 `preview` 同样可用 AI 协作面板；生产包无热重载/无网络调用；`typecheck`、`test`、`build` 全绿；无新增依赖；世界契约/示例世界/vite 配置未变。
