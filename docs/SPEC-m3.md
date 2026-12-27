# M3「行为 / 可玩层」规格 · v0.1

> 状态：由 DeepSeek 直接实现（制作人 2026-12-27 要求注意 GPT 额度，M3 不动用 Codex/Plus 额度）
> 依据：`docs/ARCHITECTURE.md` 第 3、5、6 节；`docs/world-schema-v0.md` 为规范性契约（本轮只做**可选字段的加法**并同步文档）
> 必须回归保持：M0 漫游、M1 编辑器/WorldStore、M2 AI 协作与全部 106 项既有测试。

## Part A · M3a：游玩模式（步行 / 重力 / 碰撞 / 跳跃）

### A1. 用户可见行为
- 漫游模式右上角新增「开始游玩」按钮 `#btn-play-mode`；进入后按钮变「结束游玩」，隐藏「编辑世界」，显示准星 `#crosshair`；点击画面锁定鼠标（沿用 Pointer Lock 与鼠标环顾），`Esc` 释放。
- 游玩时：`W A S D` 相对视角方向移动，`Shift` 奔跑，`Space` 跳跃（按住不连跳），`R` 回到出生点，`Esc` 释放鼠标。HUD 提示相应变化（可用 `#play-hints`）。
- 结束游玩恢复漫游模式、相机回到世界文件声明的相机，准星/交互提示隐藏，编辑世界按钮恢复可见。
- 出生点：当前世界 `camera.position` 向下偏移眼高作为脚底位置，朝向沿用相机 yaw/pitch；玩家会自然落到地面。跌落低于世界约 30 米自动回到出生点。
- 碰撞：所有实体都视为实心（与拾取相同的世界 AABB：box/cylinder 用 ±0.5 立方体近似，plane 用 0.001 薄盒，按实体缩放与旋转）。玩家为竖直 AABB：半径 0.35m、身高 1.8m、眼高 1.65m。
- 物理常量：步行 4.5 m/s、奔跑 7.5 m/s、跳跃初速度 7 m/s、重力 22 m/s²、自动上台阶高度 0.35m；`dt` 在步进内 clamp 到 ≤ 0.1s。
- 自动上台阶：仅当脚踩地面且前方被挡、且在 +0.35m 高度横移无碰撞、并且新位置下方存在不高于 +0.35m 的支撑面时，才抬升到该支撑面；不能借此爬墙。
- 期间编辑器快捷键/点选禁用；结束游玩回到漫游。

### A2. 模块与测试（纯逻辑，不依赖 DOM/WebGPU）
新增 `src/play/player.ts`（与 `src/play/collision.ts` 可合并）：
- `export type PlayerState = { position: Vec; velocity: Vec; grounded: boolean; jumpHeld: boolean }`
- `export type PlayerInput = { forward: boolean; back: boolean; left: boolean; right: boolean; jump: boolean; sprint: boolean }`
- `export const PLAYER = { radius: 0.35, height: 1.8, eyeHeight: 1.65, stepHeight: 0.35, walkSpeed: 4.5, sprintSpeed: 7.5, jumpSpeed: 7, gravity: 22, maxFallSpeed: 40, killY: -30 }`
- `export function createPlayer(camera: World['camera']): PlayerState`（脚底出生点 = camera.position - eyeHeight，速度 0）
- `export function makeSolids(entities: readonly Entity[]): AABB[]`
- `export function stepPlayer(state: PlayerState, yaw: number, input: PlayerInput, dt: number, solids: readonly AABB[], spawn: Vec): { respawned: boolean }`
  - 逐轴（X → Z → 竖直 Y）移动与 AABB 推出；水平移动按 yaw 取朝向；对角归一化；地面/空中使用同一速度目标（空中控制减弱可选）；跳跃仅当 grounded 且 jump && !jumpHeld；gravity 持续作用；落地/顶头处理速度归零；低于 killY 重置到 spawn 并返回 respawned=true。
  - 修改 state 就地更新，返回值表示是否重生。
- `tests/play.test.ts` 至少覆盖：落地停在地面；撞墙不穿透；斜向沿墙滑动；跳跃后落回；按住空格不连跳；奔跑速度大于步行；0.22m 台阶可自动走上、2m 高墙不能爬；旋转/缩放后的实体碰撞盒正确；坠落触发重生到 spawn；dt 被 clamp；确定性。

### A3. 主应用接入
- `src/app/input.ts` 改为支持三态模式：`'fly' | 'edit' | 'play'`，`setMode(mode)` 替代 `setEditing(bool)`；edit 仍左键点选/右键拖动环顾，fly/play 点击画面均请求 Pointer Lock，mousemove 在锁定或 edit 右键拖动时调用当前相机 turn；表单聚焦守卫保留；模式切换/失焦清空按键。
- `src/main.ts` 增加模式状态 `fly/edit/play`、游玩按钮/准星/交互提示/Play 提示的显示切换、玩家状态与碰撞体缓存（世界快照变化时重建），帧循环在 play 模式调用 `stepPlayer` 并用相机 `yaw/pitch` 同步相机 `position/target`；`R` 在 play 时重生、否则仍重置相机；`gpu.draw(camera.view)`（选择高亮空）。保持 M0/M1/M2 所有行为与 AI 面板可用。
- `index.html` / CSS：`#btn-play-mode`、`#crosshair`、`#interact-prompt`、`#play-hints`；标题更新为 M3。现有 `#btn-edit-mode` 定位逻辑不变（编辑模式移入面板头部；返回漫游时回到右上角）。游玩/编辑按钮在互相的模式下隐藏。
- 现有运行时测试更新/补充（如需），确保没有未捕获异常。

## Part B · M3b：可交互对象（数据驱动）

### B1. 世界契约的可选扩展（加法，schemaVersion 仍为 0）
`docs/world-schema-v0.md` 的 Entity 增加**可选**字段：
```json
"interaction": { "prompt": "点亮金心", "range": 5, "color": [1, 0.72, 0.18] }
```
- `interaction` 对象只允许 `prompt`（字符串 1..40 字）、`range`（数字 0.5..20）、`color`（颜色 [r,g,b] 0..1），三者必填；未知字段报错；缺失则无交互（不注入默认值）。
- 默认世界 `worlds/tower-floor-01.world.json` 给 `heart` 添加 `interaction: { prompt: "点亮金心", range: 5, color: [1,0.72,0.18] }`。
- `src/world/types.ts` 的 `Entity` 增加 `interaction?: Interaction`（导出 `Interaction` 类型）；`src/world/validate.ts` 严格校验上述规则（错误路径如 `$.entities[101].interaction.prompt`）。
- `tests/world.test.ts` 补充合法/非法 interaction 用例（缺 prompt、prompt 空/超 40、range 越界、color 越界、未知字段）。

### B2. WorldStore 新命令 `entity.setInteraction`
- `WorldCommand` 增加：`{ type: 'entity.setInteraction'; id: string; interaction: { prompt: string; range: number; color: Vec } | null }`
- 语义：`null` 删除该实体 `interaction` 字段；对象则整体替换；缺失/非法字段由 WorldCore 校验返回错误；找不到实体沿用原 SEMANTIC_ERROR；原子提交、撤销、批量与既有命令一致。
- `describeCommand` 支持该命令（合法显示“设置实体 X 的交互：<prompt>（范围 N，颜色 [..]）”/“清除实体 X 的交互”；畸形输入不抛异常）。
- 测试补充：store 命令成功/清除/失败路径；batch 中包含该命令；ai-protocol 的 describe 测试。

### B3. AI 协议与提示词同步
- `docs/AI-PROTOCOL.md` 命令表加入 `entity.setInteraction`；字段约束与 interaction 定义一致。
- `buildEditPrompt`：命令列表加入 `entity.setInteraction`，说明三种字段与清除方式，并在规则/实体摘要中体现（实体 JSON 自动包含 interaction，无需额外处理）；提示仍要求只输出 JSON。
- `buildNewWorldPrompt`：规则摘要补充可选 `interaction` 字段及其约束，允许实体带该字段；最小示例可保持不带。
- `tests/ai-prompt.test.ts` 增补关键字断言；既有全部测试继续通过。

### B4. 游玩交互（运行时）
- 新增 `src/play/interact.ts` 纯逻辑：
  - `export function nearestInteraction(entities: readonly Entity[], eyeOrCenter: Vec): { entity: Entity; distance: number } | undefined`：对存在 interaction 的实体，用玩家眼睛位置（或玩家中心，规格固定为**玩家脚底位置 + 眼高/2** 即身体中心）到实体世界 AABB 最近点的距离；在 range 内取最近（并列取数组中靠前者）；返回实体与距离。为方便实现，可再导出 `distanceToAABB(point, bounds)`。
  - 测试：范围内/外、取最近、并列稳定、AABB 最近点、无交互实体忽略。
- 游玩时每帧寻找最近的可交互实体；若存在且其当前 `color` 不等于 `interaction.color`，在 `#interact-prompt` 显示 `按 E：${interaction.prompt}`；若已等于目标色（已点亮）则隐藏提示。
- 按 E（边沿触发，按住不重复）：若有可激活目标，调用 `store.dispatch({ type: 'entity.setColor', id, color: interaction.color })`；成功后（经 present → gpu.replace）画面颜色变化、HUD 提示消失、世界变“已修改”；失败时 console.error 并在提示中显示错误，不崩溃。
- 交互后世界状态是真实修改：退出游玩回到编辑/漫游可见新颜色、可撤销、可导出；不额外存一套游戏状态。
- 测试：交互命令走 WorldStore 的集成（纯逻辑即可：nearestInteraction 返回实体 → dispatch setColor 成功且撤销恢复）；运行时不直接改快照。
- 编辑器暂不新增 interaction 的可视化表单（M3 范围）：可用世界文件 JSON、AI `entity.setInteraction` 指令编辑；在 README/规格中写明。

## Part C · 验收清单（制作人）
1. 右上出现「开始游玩」；点击进入后按钮变「结束游玩」、编辑按钮隐藏、准星可见；点击画面锁定鼠标，Esc 释放；结束游玩恢复漫游与初始相机。
2. WASD 行走、鼠标环顾、Shift 奔跑、Space 跳跃（按住不连跳）、R 回出生点；走几步会自然站在地面（court 上）。
3. 撞到立柱/塔身/平台边缘不会穿透；斜着走能沿墙滑动；走到台阶处能自动逐级走上 sanctum；不能爬上高墙；从边缘掉下去会回到出生点。
4. 走近塔顶心形下方（sanctum 上）出现「按 E：点亮金心」提示；按 E 后心形变金色、提示消失、世界变已修改；结束游玩后编辑器可见金色心形并可用撤销恢复青色。
5. 编辑器/AI：AI 指令包可 `entity.setInteraction` 添加或清除交互（预览可读、可撤销）；AI 新建提示词与协议文档已包含 interaction 规则；坏 interaction 字段预览报错不改世界。
6. 既有 M0/M1/M2 验收回归通过；`npm.cmd run typecheck`、`test`（106 + 新增全绿）、`build` 通过；生产 `preview` 同样可用；运行时零新增依赖、无外部网络；世界契约文档/README/CHANGELOG/STATUS 更新；提交记录清晰。
