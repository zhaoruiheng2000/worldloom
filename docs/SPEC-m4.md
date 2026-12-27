# M4「资产 / 表现层」规格 · v0.1

> 状态：DeepSeek 直接实现（制作人要求注意 GPT 额度，本轮不动用 Codex / Plus 额度）
> 依据：`docs/ARCHITECTURE.md` 第 3、5、6 节；`docs/world-schema-v0.md` 继续只做**可选字段的加法**
> 必须回归保持：M0 漫游、M1 编辑、M2 AI 协作、M3 游玩/交互与 123 项既有测试。

## 目标

让世界能用上真实纹理资产，并把画面从“纯色几何体”推进到有材质质感、方向光阴影和轻微高光的表现层；本地静态资源、不引入外部引擎/依赖/网络。

## Part A · M4a：纹理资产管线

### A1. 世界契约（加法）
- `material` 对象增加可选字段 `texture`：字符串，必须是安全资源路径：`assets/` 开头、仅小写字母/数字/`_`/`-`/`/`，扩展名 `.png` / `.webp` / `.jpg` / `.jpeg`，不含 `..` 或协议（校验器用正则强制）；未知字段仍报错；缺失不注入默认值。
- 语义：若存在 `texture`，渲染该实体时用采样纹理的 RGB（sRGB 解码后线性）**乘以**实体 `color`、图案 tint 与光照；纹理 UV 复用现有 `pattern.xy` 坐标（即 `uv × scale / patternScale`，repeat 采样）。`pattern` 仍照常生效（可叠加）；`none` 时仅纹理。缺失/加载失败时回退为 1×1 白色纹理（等同无纹理），不得崩溃。
- 文档：`docs/world-schema-v0.md` 的 material 允许键与说明、`docs/AI-PROTOCOL.md` 的材质约束同步。
- 浏览器资源路径：世界放在 `worlds/`（Vite publicDir），图片资源放 `worlds/assets/…`，运行时 URL 为 `assets/…`（通过 `new URL(ref, document.baseURI)` 解析，兼容 `base: './'` 子路径部署）。
- 校验器 `validate`：`material.texture` 非法（缺 assets/ 前缀、`..`、外部 URL、非法字符、不支持的扩展名、超长）→ `SCHEMA_ERROR` path `$.entities[i].material.texture`。`types.ts` 的 `Material`/实体类型同步。

### A2. 资源与默认世界
- 新增 `scripts/generate-textures.mjs`（零依赖 Node，zlib 编码 PNG、确定性）：生成两张**原创**、可平铺的 128×128 纹理到 `worlds/assets/`：
  - `stone.png`：浅灰蓝石砖/石块质感（用于立柱、梁、台阶、圣所、门柱等）；
  - `mosaic.png`：暖色与蓝灰交错的几何镶嵌地砖（用于地面 court）。
  脚本可重复运行、字节一致；提交生成的 PNG（二进制，`.gitattributes` 已有 png binary）。
- 默认世界 `worlds/tower-floor-01.world.json` 为部分实体加上纹理（不改几何/位置/颜色以外的语义）：`court` 加 `assets/mosaic.png`（保留 checker 图案做明暗叠加）；6 根立柱 shaft、2 根 beam、west-gate/east-gate、sanctum、stair-0..6 各加 `assets/stone.png`；`material.patternScale` 按现有或合理值设定。其余实体保持无纹理。
- 载入失败（缺文件/解码失败/fetch 失败）：console.error 一次，使用白色回退；不影响其他实体与调试流程。

### A3. 引擎资源管线（浏览器）
- 新增 `src/assets/`（或 `src/engine/assets.ts`）：按资源 URL 缓存 `GPUTexture` + `GPUBindGroup`；提供 `getTextureGroup(url)`、异步加载（fetch → createImageBitmap → copyExternalImageToTexture，格式 `rgba8unorm-srgb`），用 `Map<url, 'loading'|'ready'|'failed'|BindGroup>`；同一 URL 只加载一次；加载完成前用白色 1×1 纹理绑定组；完成后自动在下一帧生效（无需重建顶点/管线）。
- 渲染器改造：
  - 场景管线新增纹理绑定组（`@group(1)`：`texture_2d<f32>` + `sampler`；repeat、linear、无 mipmap）；天空管线保持仅 group0。
  - `replace(world)` 记录每个实体的顶点区间与纹理 URL；按实体顺序把相邻同纹理实体合并为 draw run（`{firstVertex, count, texture?}`）；`draw()` 对每个 run 设置对应 group1 并 `pass.draw(count, 1, first, 0)`；选中高亮的 `vertex_index` 区间不受 firstVertex 影响。
  - 白色 1×1 回退绑定组用于无纹理/未加载/加载失败。
  - 不引入 mipmap 生成（M4 可接受轻微闪烁；README 记录为已知限制）。

### A4. 编辑器 / AI 同步
- 编辑器属性面板新增「纹理」文本输入（`data-field="texture"`，placeholder 如 `assets/stone.png`，留空清除）：onchange 通过现有 `entity.setMaterial` 提交，保留 pattern/patternScale；非法路径回填并显示字段错误；`values()` 同步显示当前纹理。
- `describeCommand` 的 `validMaterial` 允许 `texture` 合法路径；`entity.setMaterial` 描述包含纹理名（若有）；畸形输入不抛异常。
- `buildEditPrompt` / `buildNewWorldPrompt` 的材质规则补充 `texture` 字段与可用纹理列表（`assets/stone.png`、`assets/mosaic.png`），提醒 AI 只能引用存在的资源，不能编造其他文件；`parseAiReply`/Store/`entity.setMaterial` 已接受材质对象，校验器判断路径合法性。
- `docs/AI-PROTOCOL.md` 同步材质字段与可用纹理。

### A5. 测试（新增）
- `tests/assets.test.ts`（或并入相应测试）：
  - material.texture 合法/非法路径（缺 assets/、../、http、斜杠大小写、支持/不支持扩展名、超长、null/数字）校验路径正确；
  - 默认世界 court/pillar 等带有预期 texture，且 validate(source).ok；
  - `entity.setMaterial` 带 texture 成功、清除 texture 成功、非法 textpath 原子失败；`describeCommand` 含纹理描述且畸形输入不抛异常；
  - 提示词包含 `texture` 字段、`assets/stone.png`、`assets/mosaic.png` 与“只能引用存在资源”的提示；
  - 纯逻辑 draw-run 分组（若抽成纯函数 `src/engine/runs.ts`：无纹理、连续同纹理合并、交替纹理拆分、空列表、选择区间边界与顶点数一致）；
  - 资源路径解析（`resolveAssetUrl(base, ref)` 纯函数或逻辑）。
- 现有 123 项测试全部保留通过。

## Part B · M4b：方向光阴影 + 轻量高光

### B1. 数学
- `src/engine/math.ts` 增加 `ortho(left,right,bottom,top,near,far)`（WebGPU 0..1 深度、列主序），单测覆盖近/远平面映射到 0/1 与中心投影。

### B2. 渲染器
- 均匀缓冲 `Frame` 末尾追加 `shadowVP: mat4x4f`（16 floats；总 60 floats / 240 字节），原有字段索引不变（top.w / bottom.w 选中区间保持）；scene 与 shadow 两个管线共享同一 uniform buffer。
- 阴影贴图：2048×2048 `depth32float`，usage RENDER_ATTACHMENT|TEXTURE_BINDING；比较采样器（linear compare, clamp_to_edge）。世界包围盒（所有实体世界 AABB 的并集）→ 中心与半径 → 方向光视锥：光位 = 中心 − sunDir × (2R+10)、看向中心；正交范围 ±(1.1R+2)、near 0.1、far 4R+40；阴影矩阵 = ortho × lookAt。
- `replace(world)` 中（构建顶点与 uniform 后）执行一次阴影深度 pass：阴影管线（vertex `shadow`，只读位置 + uniform 的 shadowVP；无 fragment；深度格式 depth32float；cullMode none）绘制全部顶点；阴影 pass 以 depth clear=1 写入阴影贴图。世界改变时阴影自动重算；主画面每帧不再重复渲染阴影。
- 场景管线新增 group2：`texture_depth_2d` + `sampler_comparison`（阴影贴图 + 比较采样器）。
- WGSL：
  - 顶点入口 `shadow(@location(0) p)` 返回 `frame.shadowVP * vec4f(p,1)`；
  - 片段 `shade` 中采样纹理 `textureSample(tex, samp, i.pattern.xy).rgb`（sRGB 纹理直接得线性值）；无纹理时绑定白色 1×1；
  - 计算 N、L = normalize(-sun.direction)、diffuse；阴影因子：世界坐标加小法线偏移（约 0.03）经 shadowVP → NDC → UV 翻转 y → 边界外视为 1，内部 3×3 PCF `textureSampleCompare(shadowMap, shadowSampler, uv+offset, ndc.z - bias)`（bias ~0.0015）；环境光不乘阴影，太阳光乘 shadow；
  - 轻量 Blinn-Phong 高光：`spec = pow(max(dot(N,H),0), 24) * 0.18 * diffuse * shadow`，加入 sun 贡献；仍在线性空间计算后转 sRGB。
- 选中青色高亮、天空、雾、图案叠加、sRGB 输出与确定性保持；性能目标 60fps（阴影静态只算一次）。
- 若 WebGPU 适配限制导致阴影/比较采样失败：必须仍可启动（可捕获并降级为无阴影）或明确记录；不得白屏。

### B3. 测试与验收
- 新增 math ortho 单测；纯逻辑 draw-run/路径/材质校验测试；现有 123 项全绿。
- Edge 实测（制作人/自测）：
  1. 首帧能看到 default 世界的石纹立柱/梁/台阶与镶嵌地面，纹理随实体颜色着色、无拉伸异常；运行 `node scripts/generate-textures.mjs` 两次，png 字节一致。
  2. 阴影：立柱/台阶在地面/墙面投下清晰方向性阴影，移动视角阴影稳定、无明显条纹痤疮或大面积漏光；无纹理实体仍正常。
  3. 颜色/缩放/旋转改动与热重载后阴影与纹理同步更新；编辑模式选中高亮、增删、撤销、导入导出、AI 协作、游玩模式与按 E 金心交互全部回归通过。
  4. 不存在的纹理（如 `assets/missing.png`）：世界仍能加载渲染（白纹理回退 + 控制台一条错误）；纹理路径非法（`../x.png`、`http://…`）被世界校验拒绝并显示字段错误。
  5. 编辑器「纹理」输入可设置/清除并即时生效；AI `entity.setMaterial` 带 texture 可预览应用并可撤销。
  6. `npm.cmd run typecheck`、`test`、`build` 全绿；生产 `preview` 同样显示纹理与阴影；无新增运行依赖；`AGENTS.md` 如仍被锁定则在 STATUS 记录。

## Part C · 不在 M4 范围
- 不引入 glTF/OBJ 模型导入、骨骼动画、PBR 金属/粗糙度工作流、法线贴图、HDRI、后处理堆栈、音频、多人；纹理先限于 `assets/` 下的本地 PNG/WebP/JPEG，先两张原创生成纹理；不加入 M5 发布/协作功能。
