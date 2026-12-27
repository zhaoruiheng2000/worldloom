# M5「分发 / 协作」规格 · v0.1

> 状态：DeepSeek 直接实现（制作人要求注意 GPT 额度，本轮不动用 Codex / Plus 额度）
> 依据：`docs/ARCHITECTURE.md` 第 1、2、6 节（North Star 最后一环：可分享、可再编辑的世界包；分发/协作：打包、部署、版本比较）
> 必须回归保持：M0 漫游、M1 编辑/导入导出/热重载、M2 AI 协作、M3 游玩/交互、M4 纹理/阴影与 155 项既有测试。
> 本里程碑**不改世界契约、不加运行依赖、不加 AI 命令**；`.world.json` 仍是唯一场景格式。

## 目标

完成 North Star 最后一段：把世界（含引用纹理）装进一个可离线传递、可校验、可再编辑的**世界包**，并让创作者能对两个版本做语义对比，支持世界长期演化；`npm.cmd run build` 的静态产物继续可部署到任意根路径或子路径。

## Part A · M5a：自包含世界包 `.worldpack`

### A1. 容器格式（v1）

- 一个扩展名为 `.worldpack` 的 ZIP 容器（也可保存为 `.zip`）；ZIP 使用 **stored（method 0）**，固定 DOS 时间 1980-01-01 00:00，UTF-8 文件名，无加密、无 ZIP64、无多磁盘、无 data descriptor。**不压缩**（PNG 等已压缩，换取零依赖与确定性）。
- 条目固定且唯一：
  - `manifest.json`：UTF-8 JSON，允许键仅 `format`（必须 `"worldloom.worldpack"`）、`version`（整数 `1`）、`world`（必须 `"world.json"`）、`assets`（数组，按 `path` 升序）。每条 asset 仅含 `path`（安全 `assets/...` 纹理路径，同 `isTexturePath`）、`bytes`（整数，文件字节数）、`sha256`（64 位小写十六进制）。
  - `world.json`：来自 `store.serialize()` 的规范文本（2 空格缩进 + 末尾换行），导入时交给 WorldCore `parseWorld` 全量校验。
  - 每个被引用的纹理按原路径存放（如 `assets/stone.png`）。同一路径只存一份。
- 自包含：导出时收集当前快照所有实体的 `material.texture` 唯一引用，逐一读取并写入；**只有被引用的纹理**进入包。导入时要求世界引用的每个纹理都在包内；缺失、重复、哈希/字节数不符、CRC 错、未在 manifest 中声明的多余文件都拒绝，旧世界与旧资源保持不变。
- 上限：整包 ≤ 16 MiB；`manifest.json` ≤ 64 KiB；`world.json` ≤ 1,048,576 字节（WorldCore 限制）；资源数量 ≤ 64；单个资源 ≤ 8 MiB；条目路径只允许 `manifest.json`、`world.json`、`assets/...`（安全路径）。
- 可复现：同一份世界文本 + 同一组资产字节，导出两次的 `.worldpack` 字节完全一致（固定 ZIP 时间、固定条目顺序：`manifest.json`、`world.json`、资源按 `path` 升序；manifest 内 assets 按 `path` 升序）。
- 非场景格式：包内 `world.json` 就是唯一世界文档，manifest 只记录打包与完整性信息，不引入第二套场景 JSON 或新世界字段。

### A2. 纯逻辑模块

- `src/package/zip.ts`：零依赖的 stored-ZIP 读写（CRC32、中央目录、EOCD），错误用可读中文/结构化结果；拒绝压缩方法、加密、ZIP64、多磁盘、重复条目、越界/截断、CRC 不符。
- `src/package/pack.ts`：
  - `const WORLDPACK_FORMAT = 'worldloom.worldpack'`, `version = 1` 与上限常量。
  - `buildWorldPack(worldText: string, assets: ReadonlyMap<string, Uint8Array>): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; errors: WorldError[] }>`：先 `parseWorld(worldText)`；按世界引用收集必需纹理（只打包被引用项）；缺失资产报错；计算 SHA-256（Web Crypto `crypto.subtle.digest`，不可用时返回可读错误）；输出确定性 ZIP。
  - `parseWorldPack(bytes: Uint8Array): Promise<{ ok: true; world: World; worldText: string; assets: Map<string, Uint8Array>; manifest: WorldPackManifest } | { ok: false; errors: WorldError[] }>`：检查 ZIP/大小/manifest schema/路径/数量/声明文件与条目一致/字节数/SHA-256；`parseWorld(worldText)`；检查每个引用纹理都在包内且包内资源均已在 manifest 声明；返回默认值已补齐的 world。
  - `isWorldPackBytes(bytes)`（ZIP 本地文件头签名 `PK\x03\x04`）与 `readWorldFile(bytes)`（ZIP → 世界包；否则 UTF-8 文本 → `parseWorld`；返回 `{kind:'world'|'pack', world, worldText, assets?}`，供导入与版本对比共用）。
  - 错误统一 `WorldError`：ZIP 结构 `PARSE_ERROR` path `$`；manifest/资产/世界字段用 `SCHEMA_ERROR`/`SEMANTIC_ERROR` 与具体路径（如 `$.assets[0].sha256`、`$.assets["assets/stone.png"]`、`$.entities[0].material.texture`）。
- `src/package/browser.ts`：`collectWorldAssets(world, resolve): Promise<...>`，对世界引用的唯一纹理按当前解析器（磁盘站点 URL 或已导入包的对象 URL）`fetch → arrayBuffer`；任何纹理读取失败返回错误（path 指向实体 `material.texture` 或 `$.assets[...]`），不产生半成品包。
- `src/app/assets.ts`：浏览器资源登记/覆盖表：`createAssetRegistry(base)` → `{ resolve(ref), adopt(files), clear(), dispose() }`。`resolve` 优先返回已导入世界包的对象 URL（按 `ref` 键），否则 `resolveAssetUrl(ref, base())`；`adopt` 为包内字节创建 Blob URL 并替换旧覆盖（revoke 旧 URL）；`clear` 撤销并清空。`src/engine/textures.ts` 改为接收 `resolve(ref)` 函数而非 base；渲染器 `renderer(canvas, resolve)` 使用它；纹理缓存继续按解析后 URL 工作。导入另一个世界包、导入普通 `.world.json`、AI 整份替换、磁盘热重载/载入都应清掉旧包覆盖，避免旧资源串到新世界。

### A3. 编辑器 UI（同一 WorldStore）

- 工具条保留「导出」（`.world.json`）；新增按钮 `#btn-export-pack`「导出世界包」，导出下载 `<安全世界名>.worldpack`；成功后在 `#editor-status`（新增 `role="status"` 区域）提示包名/字节数/纹理数，并标记未修改；读取纹理失败、打包失败则显示错误且不下载、不标已保存。
- 导入文件选择框 `#file-import` 接受 `.json,.world.json,.worldpack,.zip`；`#btn-import` 仍打开它。导入逻辑：走 `readWorldFile`；普通世界/世界包最终都由 `store.load(worldText)` 提交（清空历史、重置相机、校验失败保留原世界）；世界包校验通过且 `store.load` 成功后才 `assets.adopt`，再 `afterLoad`。普通 JSON 导入/其他替换清空旧覆盖。
- 成功状态用 `#editor-status`，错误继续用 `#editor-errors`；下一次成功清空错误。
- 导出流程异步，注意按钮/文件选择在等待期间不重复进入；Edge 下载确认可能延迟，Blob URL 不提前 revoke（沿用 M1 修复）。

### A4. 测试（新增）

- ZIP：stored 往返、CRC32 已知向量、重复路径、截断、CRC 损坏、method≠0（deflate）拒绝、EOCD/中央目录非法、ZIP64/加密拒绝。
- 世界包：构建→解析往返（world 内容/默认值/资产字节）；同一输入两次构建字节一致；只打包被引用纹理；缺导出纹理报错；manifest 哈希/字节数/字段非法/未知键/版本不支持；包内缺引用纹理、多余文件、未声明资源、重复条目被拒；无纹理世界可打包（assets 为空）；包大小/资源数量上限；`readWorldFile` 区分 `.world.json` 与 `.worldpack`、坏文本报错。
- 资产登记：`resolve` 覆盖优先、adopt/clear/revoke（可注入 fake URL 或直接验证 resolve 与 clear 行为）；`textureStore` 改为 resolver 的现有测试仍通过。
- 版本对比（Part B）测试见下。
- 现有 155 项测试全部保留通过。

## Part B · M5b：语义版本对比

### B1. 纯逻辑 `src/diff/world-diff.ts`

- `diffWorlds(before: Readonly<World>, after: Readonly<World>): WorldDiff`：
  - 设置类：`meta.name/author/description`、`sky` 两色、`lighting.ambient/sun`（含 direction）、`fog`（有无/颜色/密度）、`camera`（position/target/fov/near/far）逐字段比较并给出人读句子。
  - 实体：按 id 匹配。新增/删除给出实体 id（新增附 primitive）；共同实体比较 `name`、`primitive`、`position`、`rotationDegrees`、`scale`、`color`、`material.pattern`、`material.patternScale`、`material.texture`（缺失显示「无」）、`interaction`（缺失显示「无」，有则逐字段比较 prompt/range/color）。
  - 相同实体集合但相对顺序不同，记录顺序变化。
  - `WorldDiff` 至少含 `equal`、`settings: string[]`、`added: string[]`、`removed: string[]`、`changed: string[]`、`orderChanged: boolean`；顺序确定（settings 固定字段顺序；added 按 after 顺序；removed 按 before 顺序；changed 按 after 顺序；字段顺序固定）。
  - `formatWorldDiff(diff): string` 输出人读中文（两个版本一致 / 差异摘要 + 分区列表，列表项用 `+`/`-`/`~` 等可辨前缀）。
- 不改世界；不依赖 DOM/WebEngine。

### B2. 编辑器 UI

- `#editor-panel` 在属性面板之后、AI 协作之前新增「版本对比」区 `#diff-panel`（标题、说明“不会修改当前世界”）、按钮 `#btn-diff-file`（选择旧版本对比，打开 `#diff-file`，accept `.json,.world.json,.worldpack,.zip`）、按钮 `#btn-diff-disk`（与磁盘版本对比）和结果区 `#diff-result`（`pre`，可滚动，初始隐藏）。
- `#btn-diff-file`：读取 `readWorldFile`（普通世界或世界包均可；不应用包内资产，只比较世界语义）→ 以“旧文件为 before、当前快照为 after”调用 `diffWorlds` 并显示 `对比：<文件名> → 当前世界` + `formatWorldDiff`。解析失败用 `#editor-errors`，当前世界不变。
- `#btn-diff-disk`：读取 `./tower-floor-01.world.json`（`cache: 'no-store'`）→ `parseWorld` → 当前世界对比；读取/校验失败显示错误且当前世界不变。
- 对比结果显示后若当前世界因任何命令/AI/撤销/重载而变化，结果区自动标为过期（「当前世界已变化，请重新对比」）；不修改世界、历史或脏状态。
- 与热重载/AI 面板/`#editor-errors` 互不干扰。

### B3. 测试

- 相同世界 → `equal: true`、`formatWorldDiff` 为“两个版本一致”。
- 世界名/相机/太阳方向/雾有无等设置变化逐条识别。
- 实体新增、删除、颜色/位置/缩放/旋转/图案/patternScale/texture/名称/交互变化；未变字段不误报；缺失 texture/interaction 与存在值互转；仅顺序变化。
- 自定义世界夹具（1–3 个实体）验证确定性（重复调用相等、顺序稳定）和 `formatWorldDiff` 文本包含关键人读信息。

## Part C · 发布 / 验证 / 文档

- `npm.cmd run build` 产物（`dist/index.html`、`assets/index-*.js|css`、`assets/stone.png`、`assets/mosaic.png`、`tower-floor-01.world.json`）可部署到任意静态站点根路径或子路径（`base: './'`）；用本地子路径静态服务器实测 `/worldloom/` 下 M5 可加载、纹理与阴影正常、导出/导入/对比可用（或如实记录限制）。
- Edge 实测：默认世界 M4 回归；导出 `.worldpack` → 修改当前世界（改色/改纹理）→ 导入刚导出的包 → 世界与纹理恢复、状态未修改、撤销禁用；导出一个无纹理/带纹理世界包并在导入后确认资源来自包（而不是站点默认文件）；导入缺纹理/损坏包失败且旧世界保留；编辑器改纹理（输入/清空/撤销）；版本对比选文件（含过去版本的世界包）与对比磁盘；对比结果过期；AI 面板、游玩按 E、热重载冲突回归；`preview` 同样可用。
- 文档：新增 `docs/decisions/0004-worldpack.md`（世界包是传输容器、唯一世界格式不变、确定性/完整性策略，需制作人验收确认）；README 新增「世界包（M5）」「版本对比（M5）」「发布到静态站点」；CHANGELOG/STATUS/`docs/reviews/M5-review-2026-12-27.md` 与截图。
- 不在 M5：多人实时协作、账号/云端存储、在线发布后台、社区分享、加密签名、压缩 ZIP/deflate、ZIP64、图片格式转换、资产内容 diff（只比较世界语义；包 manifest 的哈希校验覆盖导出/导入完整性）、模型/音频、M6。

## 验收清单（制作人）

1. 编辑模式工具条出现「导出世界包」；点击后 Edge 下载 `<世界名>.worldpack`（点「保存」），状态提示已导出，显示未修改。
2. 导入该世界包后世界、纹理和画面与导出时一致；文件「导入」仍可导入 `.world.json`，坏文件/损坏包显示具体错误且不破坏当前世界。
3. 编辑模式「版本对比」：改世界名/某个实体颜色/纹理后，点「与磁盘版本对比」能看到逐条人读差异；选择旧 `.world.json` 或 `.worldpack` 对比也正常；结果不影响当前世界，改动后结果自动过期。
4. 修改世界后导出世界包，再导入之，纹理和颜色恢复；撤销/重做历史被清空（替换世界语义，有提示/状态）。
5. 旧 M0–M4 验收回归通过（纹理/阴影/编辑器/导入导出/AI/游玩按 E/热重载）；`typecheck`、`test`、`build` 全绿；无新增运行依赖；`.world.json` 契约未改。
