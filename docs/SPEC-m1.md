# M1「可编辑内核 + 最小编辑器」规格 · v0.1

> 状态：M1a 待实现（由 Codex 经本地 CLI 执行）；M1b 待 M1a 评审通过后实施
> 依据：`docs/ARCHITECTURE.md` 第 5 节、`docs/world-schema-v0.md`（规范性契约，不得修改）
> 当前里程碑从 M0 提升为 M1。M0 的全部行为必须回归保持。

本规格分两部分：
- **Part A（M1a）**：WorldStore + 命令层（纯逻辑、测试驱动），并接入主应用成为世界状态的唯一所有者。**不做任何 UI。**
- **Part B（M1b）**：在 M1a 之上加最小编辑器 UI。**等 M1a 评审通过后才做。**

---

# Part A · M1a：WorldStore 与命令层

## A1. 目标

把「世界状态」收进唯一的所有者 `WorldStore`：所有修改都必须是一条可序列化的命令，经校验后原子提交；支持撤销/重做、保存状态、序列化与载入。主应用（渲染器、热重载、HUD）改为只读 Store 快照。**M0 的手感与行为不变。**

## A2. 新增模块与公开接口

新增 `src/edit/`（纯逻辑，不 import DOM / WebGPU / 渲染器）：

```ts
// src/edit/index.ts 对外导出（名称必须一致，便于 M1b 与测试使用）
import type { World, WorldError, Vec } from '../world/types'

export type Material = World['entities'][number]['material']
export type EntityInit = {
  id?: string
  name?: string
  primitive: 'box' | 'plane' | 'cylinder'
  position?: Vec
  rotationDegrees?: Vec
  scale?: Vec
  color: Vec
  material?: { pattern?: Material['pattern']; patternScale?: number }
}

export type WorldCommand =
  | { type: 'entity.add'; entity: EntityInit }
  | { type: 'entity.remove'; id: string }
  | { type: 'entity.setTransform'; id: string; position?: Vec; rotationDegrees?: Vec; scale?: Vec }
  | { type: 'entity.setColor'; id: string; color: Vec }
  | { type: 'entity.setMaterial'; id: string; material: Material }
  | { type: 'entity.setName'; id: string; name: string | null }
  | { type: 'meta.setName'; name: string }

export type Outcome =
  | { ok: true; revision: number }
  | { ok: false; errors: WorldError[]; revision: number }

export interface WorldStore {
  getSnapshot(): Readonly<World>
  getRevision(): number
  subscribe(listener: (world: Readonly<World>, revision: number) => void): () => void
  dispatch(command: WorldCommand): Outcome
  undo(): boolean
  redo(): boolean
  canUndo(): boolean
  canRedo(): boolean
  isDirty(): boolean
  markSaved(): void
  serialize(): string
  load(text: string): Outcome
}

export function createWorldStore(initial: World): WorldStore
```

实现可拆成 `src/edit/commands.ts` + `src/edit/store.ts` + `src/edit/index.ts` 等；公开导出名必须一致。`initial` 必须是已通过 WorldCore 校验、带默认值的完整 `World`（由 `parseWorld` / `validate` 得到）。

## A3. 语义（必须严格实现）

### A3.1 命令通用规则

1. 命令是**纯数据**（能被 `JSON.parse(JSON.stringify(cmd))` 还原后产生同样结果）。
2. 每条命令应用到当前世界的深拷贝上，得到候选世界；用 `src/world/validate.ts` 的 `validate()` 做全量校验。
3. 全部通过才提交：
   - revision + 1；
   - 旧快照压入 undo 栈（最多保留最近 **100** 条，超出丢弃最旧）；
   - 清空 redo 栈；
   - 生成新的深冻结（deep-frozen）快照；
   - 同步通知所有订阅者 `(snapshot, revision)`。
4. 任何失败：返回 `{ ok: false, errors, revision }`（revision 为当前值），**世界、revision、历史、快照引用、订阅者都不变**；不得抛未捕获异常。
5. 找不到实体：`code: 'SEMANTIC_ERROR'`，`path: '$.entities'`，`message` 中包含 `找不到实体 "<id>"`。
6. 未知命令类型（运行时意外值）：返回一条 `SEMANTIC_ERROR` 错误，不改变状态。
7. 命令造成的字段不合法（颜色、scale、名称长度、实体数量上限 500、id 格式/重复等）由全量校验返回，`path` 为对应世界字段路径（如 `$.entities[120].color[1]`）。
8. 保持实体顺序：`entity.add` 追加到末尾；`remove` 保持其余顺序；字段修改不改变顺序。

### A3.2 各命令

| 命令 | 语义 |
|---|---|
| `entity.add` | 用 `EntityInit` 构造完整实体：缺省 `position [0,0,0]`、`rotationDegrees [0,0,0]`、`scale [1,1,1]`、`material {pattern:'none', patternScale:1}`；`name` 未给则不带该字段。未给 `id` 时**确定性**生成：`entity-001`、`entity-002`… 取最小的未被占用的编号（匹配 id 正则、全局唯一）。给了 `id` 则用给定的（唯一性与格式由校验器把关）。最多 500 个实体，超出则失败 |
| `entity.remove` | 按 id 删除实体 |
| `entity.setTransform` | 至少提供 `position` / `rotationDegrees` / `scale` 之一，否则返回 `SEMANTIC_ERROR`（path `$.entities`，message 说明至少需要一项）；提供的向量整体替换，未提供的保持不变 |
| `entity.setColor` | 替换该实体 `color` |
| `entity.setMaterial` | 整体替换为该 `material`（`pattern` 与 `patternScale` 都要有；取值由校验器把关） |
| `entity.setName` | 字符串则设置 `name`；`null` 则删除 `name` 字段 |
| `meta.setName` | 替换 `meta.name`（1..80 字符，由校验器把关） |

### A3.3 历史、脏状态、序列化、载入

- `undo()`：undo 栈为空返回 `false`（无变化）；否则把当前快照压入 redo 栈、恢复上一个快照、revision + 1、通知订阅者、返回 `true`。
- `redo()`：对称；redo 栈为空返回 `false`。
- 任何新的成功命令都会清空 redo 栈；失败的 dispatch 不碰历史；`load` 成功会清空 undo/redo 两个栈。
- `canUndo()` / `canRedo()` 反映栈是否非空。历史记录保存完整世界快照即可（世界很小）。
- `load(text)`：调用 `parseWorld(text)`（`src/world/load.ts`，含字节上限、JSON 语法、严格校验、默认值与错误模型）。
  - 失败：返回 `parseWorld` 的错误，状态/revision/历史/快照/订阅都不变。
  - 成功：替换世界，清空 undo/redo，revision + 1，把新世界设为「干净基线」，通知订阅者。
- `serialize()`：输出 `JSON.stringify(snapshot, null, 2) + '\n'` 的 UTF-8 文本；必须能被 `parseWorld` 重新解析为与快照深度相等的世界；输出稳定（同一状态同文本）。
- `markSaved()`：把当前世界设为新的「干净基线」；不改历史、不改 revision，不必通知。
- `isDirty()`：当前序列化文本与最近一次「干净基线」（`createWorldStore` 初始世界 / `load` 成功 / `markSaved`）不同则为 `true`。因此：编辑后脏；导出后干净；撤销回基线后也应为干净。

### A3.4 快照与订阅

- `getSnapshot()` 返回**深冻结**的 World（递归 `Object.freeze`，数组也冻结）；同一 revision 内返回同一个引用；任何修改快照的尝试都不得影响 Store。
- `subscribe(listener)` 返回退订函数；提交成功、undo、redo、load 成功时同步调用；失败操作不调用；退订后不再收到通知。
- `getRevision()` 初始为 0。

## A4. 接入主应用（M1a 范围）

- 重构 `src/main.ts`、`src/app/hot-reload.ts`（及必要的 HUD/load 辅助）：
  - 首次成功加载世界后创建/持有唯一 `WorldStore`；渲染器永远用 `store.getSnapshot()` 的数据重绘（订阅快照变化）。
  - 渲染器、相机、输入、热重载都不得再持有或修改另一份世界数据。
  - 热重载合法文件 → 走 `store.load(text)` → 订阅回调里 `gpu.replace(snapshot)`，更新相机来源 `source = snapshot.camera`，**已有相机保持不动**，世界名更新；相机不存在则新建。
  - 热重载非法文件 → 用现有错误面板报错并保留上一份有效世界（M0 行为）。
  - 首次加载失败、重新加载按钮、无 WebGPU 提示、HUD 操作提示、指针锁定、WASD/QE/Shift/R、开发模式热重载、生产不轮询——**全部保持 M0 行为**。
  - 保持 `vite.config.ts`（`base: './'`、`publicDir: 'worlds'`）和世界文件加载路径不变；不得新增运行时依赖；`docs/world-schema-v0.md` 不改。
- M1a **不做**界面控件、拾取、侧栏等任何 UI；页面看起来应与 M0 完全相同（建议本轮不改 HUD 文案）。

## A5. 测试（必须新增并全部通过）

新增 `tests/store.test.ts`（可拆多个文件），至少覆盖：

1. `entity.add`：默认值、自动 id 生成（`entity-001`、跳过已占用、确定性）、指定 id；非法输入（如颜色超范围、scale 为 0、重复 id、超 500 个实体）失败且状态/revision/历史/通知不变。
2. `entity.remove`、`entity.setTransform`（部分字段、空字段失败、非法 scale 失败）、`entity.setColor`、`entity.setMaterial`、`entity.setName`（设置/清空）、`meta.setName`：成功路径、失败路径（找不到 id、非法值）。
3. 撤销/重做：多步、重做栈在新命令后清空、失败命令不污染历史、深度上限 100、撤销/重做后的 revision 与通知次数。
4. `load`：合法文本替换世界并清空历史、revision 增加、通知；非法文本状态不变。
5. `serialize()` → `parseWorld()` 深度相等且以换行结尾；`isDirty`/`markSaved` 行为（编辑→脏，导出→干净，撤销回基线→干净）。
6. 快照深冻结（尝试改顶层/嵌套/数组会抛错或无效），同一 revision 引用稳定。
7. 订阅：成功/undo/redo/load 各通知一次；失败不通知；退订生效。
8. 命令可序列化：`JSON.parse(JSON.stringify(cmd))` 与原命令 dispatch 结果相同。
9. 原有 32 个测试不做删除或弱化，全部继续通过。

## A6. 交付物与提交

- `src/edit/` 实现、主应用改造、新增测试；
- `README.md` 如有必要补一句相关说明；`CHANGELOG.md` 添加 M1a 条目；
- 更新 `docs/STATUS.md`：M1a 完成、M1b 待开始，按 Handoff 格式逐条写明验证结果与未验证项；
- 至少一个本地 git commit，例如 `feat(m1a): add WorldStore command layer`；**不 push**；
- 在最终回复里报告：改动摘要、验证命令与结果、已知问题、下一步。

---

# Part B · M1b：最小编辑器（M1a 评审通过后实施）

## B1. 目标

在同一个主应用、同一个 WorldStore 上长出「创作层」薄壳：人能点选实体、改属性、增删几何体、撤销/重做、导出与导入 `.world.json`、看到选中高亮。**所有编辑只通过 `store.dispatch`，所有显示只来自 Store 快照。**

## B2. 两种模式

- **漫游模式（默认）**：保持 M0 行为——点击画布进入鼠标锁定环顾；`Esc` 释放；WASD/QE/Shift 移动；R 重置相机。
- **编辑模式**：点击 HUD 的「编辑世界」按钮进入（按钮同时变为「完成编辑」）：
  - 立即退出鼠标锁定，显示右侧编辑器面板；
  - 左键点击画布：用当前相机射线拾取实体（世界空间 AABB 近似；取最近命中；点在空白处取消选择）；
  - 右键按住拖动：环顾（不请求鼠标锁定；阻止右键菜单）；
  - WASD/QE/Shift 仍可移动相机、R 仍重置（但当焦点在表单控件中时不得触发）；
  - 点击「完成编辑」回到漫游模式，隐藏面板并清除选中状态。
- **键盘纪律**：焦点位于 `input / textarea / select / [contenteditable]` 时，全局移动/重置快捷键一律不生效；模式切换与窗口失焦时清空按键状态。

## B3. 编辑器面板（右侧固定宽 ~320px，深色，可滚动）

必须提供稳定 id 或 `data-testid`：`#btn-edit-mode`、`#editor-panel`、`#entity-list`、`#btn-undo`、`#btn-redo`、`#btn-export`、`#file-import`、`#btn-add-box`、`#btn-add-plane`、`#btn-add-cylinder`、`#dirty-indicator`、`#hot-reload-notice`、`#btn-reload-disk`、`#editor-errors`、`#inspector`（内部字段带 `data-field`，如 `position.0`、`scale.1`、`color.0`、`pattern`、`patternScale`、`name`）。

1. **顶栏**：标题「编辑世界」、脏状态指示（已修改 / 未修改）、完成编辑按钮。
2. **操作条**：撤销、重做（禁用状态与 `canUndo/canRedo` 同步）、导出 `.world.json`、导入文件（`accept=".json,.world.json"`）。
   - 导出：用 `store.serialize()` 生成 Blob 下载，文件名由 `meta.name` 生成安全名称 + `.world.json`（空则 `world.world.json`）；触发下载后调用 `store.markSaved()`。
   - 导入：读取选中文件文本 → `store.load(text)`；失败显示错误并保持现状；成功则替换世界、清空历史、清除选中、把相机重置到新世界声明的相机（新文档边界）。
3. **世界名输入框**：显示 `meta.name`；在 `change`（回车/失焦）时 dispatch `meta.setName`；失败显示错误并恢复显示。
4. **实体列表**：列出全部实体（可滚动），显示 `name`（若有）与 `id`；点击选中；选中行高亮；选中项变化时同步。120+ 实体下仍可用。
5. **添加**：三个按钮「添加方块 / 添加平面 / 添加圆柱」→ dispatch `entity.add`：放在当前相机前方约 3 米处（相机位置 + 视线方向 × 3，夹到合法范围），默认 scale `[1,1,1]`、合法浅色、material 默认；自动选中新实体；失败显示错误。
6. **属性面板**（仅选中实体时显示）：id 与 primitive 只读；name；position x/y/z；rotationDegrees x/y/z；scale x/y/z；color r/g/b；pattern 下拉（none/checker/grid）；patternScale。数值输入用 `type="number"`，在 `change` 时提交一条命令（`setTransform` / `setColor` / `setMaterial` / `setName`）；非法值（NaN、超范围、scale ≤ 0 等）被校验器拒绝 → 显示错误并把输入恢复为快照值，世界不变。
7. **删除实体**：dispatch `entity.remove`，成功后清除选中；失败显示错误。
8. **错误区**：显示最近一次命令/导入/世界错误（中文、可读）；下一次成功后清空；不崩溃。

## B4. 选中高亮（必须可见）

- 被选中的实体在 3D 画面中必须有明显高亮（例如提亮/加色/描边/叠加，由实现者定，但截图可辨），不能只在列表里有反馈。
- 高亮是**临时视图状态**（由渲染器或绘制调用接收 selectedId），不得写入世界数据、不得影响导出结果；取消选中/退出编辑后消失。

## B5. 热重载与编辑的冲突处理（仅开发模式）

- 已有轮询保留（约 1 秒）。
- 磁盘文件变化时：
  - 若 `store.isDirty()` 为假 → 走 `store.load(text)` 应用，保持相机不动（与 M0 一致），清除已不存在的选中，更新世界名；若成功则清空错误。
  - 若 `store.isDirty()` 为真 → **不应用**，记录待载入文本，显示提示条 `#hot-reload-notice`：「磁盘世界文件已更新；当前有未导出修改，已暂停自动载入」并显示 `#btn-reload-disk`「载入磁盘版本（丢弃修改）」。
  - 点击 `#btn-reload-disk` → `store.load(pendingText)`（成功则清除选择、保持相机、隐藏提示；失败则显示错误、保留现状）。提示存在期间即使随后保存/撤销变干净，也不自动应用，直到用户点击按钮或再次刷新页面。
- 首次加载失败面板、重新加载按钮的行为保持 M0。
- 提示条在漫游模式下也应可见可点。

## B6. 拾取与放置的纯逻辑（须可单测）

- 把拾取与放置写成纯函数（例如 `src/editor/pick.ts`），不依赖 DOM/WebGPU：
  - 由相机参数 + 画布像素坐标 + 画布 CSS 尺寸生成世界空间射线；
  - 实体世界 AABB：用 `model()` 变换单位包围盒 8 角点（box/cylinder 用 ±0.5 立方体近似；plane 用 XZ ±0.5、y=0 的薄盒，例如厚度 0.001），取 min/max；
  - 射线-AABB slab 求最近正 t；并列取数组中更靠前的实体；
  - 新实体位置：相机位置 + 归一化视线 × 3，并夹到契约的 −10000..10000。
- `tests/picking.test.ts`（或并入 math 测试）至少覆盖：屏幕中心射线命中正前方实体、未命中、多实体取最近、旋转后包围盒正确、平面可被命中、并列稳定性、放置位置计算与边界夹取。

## B7. 交付物与验收

- 代码、**新增拾取单测**、README 更新操作说明（编辑世界：点选、右键环顾、改属性、添加/删除、撤销重做、导出/导入、热重载提示）、CHANGELOG、STATUS 交接；
- `npm.cmd run typecheck`、`test`（含原 32 + M1a 全部）、`build` 全绿；
- 本地 git commit（如 `feat(m1b): add minimal editor`），不 push；
- 制作人/评审人工验收清单：
  1. 打开页面仍是 M0 的漫游模式；点画布能鼠标锁定环顾；按「编辑世界」退出锁定并出现右侧面板。
  2. 点选一根柱子 → 列表高亮 + 3D 画面中可见高亮；点天空取消选择。
  3. 改颜色/位置/缩放 → 画面立刻变化；非法输入（如 scale 填 0 或负数）→ 报错且输入恢复、世界不变、画面不崩。
  4. 在名称/数值输入框里打 `wasd`、`r` 等字母 → 相机不动、不重置。
  5. 添加方块/圆柱/平面 → 出现在相机前方并被自动选中；删除 → 消失；撤销/重做在画面、列表、属性面板一致。
  6. 导出 → 下载合法 `.world.json`（能被导入/校验）；导入该文件 → 世界与画面一致；导入坏文件 → 报错且原世界保留。
  7. 脏指示正确：编辑变「已修改」，导出后变「未修改」，撤销回基线也变「未修改」。
  8. 右键拖动可环顾；WASD/QE/Shift/R 在编辑模式下仍可用；「完成编辑」回到漫游且鼠标锁定恢复如常。
  9. 热重载冲突：编辑后（脏）从外部改磁盘世界文件 → 出现提示、不覆盖当前编辑；点「载入磁盘版本」→ 加载磁盘版本；干净状态下改磁盘文件 → 约 2 秒内自动更新且相机不动。
  10. `build` 后 `preview` 正常（生产模式无热重载轮询）；运行时零新增依赖、无外部引擎、无外部网络请求。

## B8. 不在 M1b 范围

- 拖拽手柄（gizmo）、框选/多选、复制粘贴、键盘微移、材质纹理、光照/天空/雾的可视化编辑、脚本、AI 生成、物理、多人协作、移动端；不要顺手做。
