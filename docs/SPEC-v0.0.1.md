# M0「第一帧」规格 · v0.0.1

> 状态：待实现（Ready for implementation）
> 验收人：制作人（人类）；实现人：由制作人指定的 AI（本轮为 Codex）
> 规范性契约：`docs/world-schema-v0.md`（两者冲突时以 schema 文件为准，并修正本文件）

## 1. 目标（一句话）

**在 Chrome / Edge 里打开一个本地页面：读取 `worlds/tower-floor-01.world.json`，用自研 WebGPU 渲染器画出原创的「浮空塔一层」，鼠标一锁就能在里面飞行游览；改世界文件，画面自动更新；改坏了，页面用中文告诉你哪个字段错了，并且画面不崩。**

这是「World → Frame」的第一颗螺丝：证明世界是数据、数据进引擎、引擎出自研。

## 2. 不做什么（Non-goals，一律留到以后）

- 不做编辑器 UI、不做属性面板、不做保存世界
- 不做物理、碰撞、重力、跳跃、角色、NPC
- 不做模型导入（glTF/OBJ）、纹理图片、音频、动画、阴影、后处理、PBR
- 不做 LLM 接入、自然语言生成世界、联网、多人、VR、移动端适配
- 不引入 Three.js / Babylon.js / PlayCanvas / PixiJS 等引擎或渲染库；运行时代码零第三方依赖
- 不追求「像某部作品一样的画面」；只追求「干净、有氛围、能被看见、能被继续改」

## 3. 技术形态

- TypeScript `strict` + 原生 WebGPU + WGSL，构建用 Vite，测试用 Vitest
- 允许的开发依赖仅：`vite`、`typescript`、`vitest`、`@webgpu/types`（版本由实现者选当前稳定版并写入 `package.json`）
- 纯静态站点：`npm.cmd run build` 产出 `dist/`，`npm.cmd run preview` 可本地预览
- 目标浏览器：桌面版 Chrome / Edge（必须能启用 WebGPU）
- 画布自适应窗口；像素比上限 2；目标 60fps @ 1280×720
- 不使用任何 CDN、外部字体或外部资源

## 4. 工程结构（建议，可微调，但须在 STATUS 说明）

```text
package.json / tsconfig.json / vite.config.ts / index.html
src/
  main.ts                  # 启动：拿 canvas → 初始化 → 加载世界 → 起循环
  world/
    types.ts               # World 及子类型的 TS 定义
    validate.ts            # 纯函数校验：unknown → { ok, world | errors }
    load.ts                # fetch 文本 + 解析 + 校验
  engine/
    math.ts                # vec3 / mat4，自写并有单测
    gpu.ts                 # WebGPU adapter/device/context 初始化
    mesh.ts                # box / plane / cylinder 程序化顶点数据
    renderer.ts            # 管线、uniform、绘制、尺寸变化、资源释放
    camera.ts              # 第一人称飞行相机状态与矩阵
    shaders/*.wgsl         # 场景着色器 + 天空等
  app/
    input.ts               # 键鼠、pointer lock
    hot-reload.ts          # 仅开发模式：轮询世界文件、换世界、保相机
    hud.ts                 # 标题/操作提示/错误面板/不支持 WebGPU 提示
tests/                     # 或与源码同目录的 *.test.ts
worlds/tower-floor-01.world.json
```

### 4.1 世界文件如何被加载

- 源文件固定为仓库根目录的 `worlds/tower-floor-01.world.json`。
- 要求：开发服务器（`dev`）和构建产物（`build`/`preview`）都能通过 HTTP 取到该 JSON。
  推荐做法：`vite.config.ts` 里设置 `publicDir: 'worlds'`，运行时 `fetch('/tower-floor-01.world.json?t=...')`；实现者可选等价方案，但必须保证两种模式都可用，并在 README 写明。
- 运行时网络请求仅限加载该世界文件及其热重载轮询；不得请求任何第三方地址。

## 5. 渲染要求（画面）

1. **相机**：透视投影，参数来自世界文件的 `camera`；固定 +Y 为上方向。
2. **天空**：全屏背景渐变，`sky.bottomColor` → `sky.topColor`（视觉上从低处到高处），不依赖外部贴图。
3. **几何体**：程序化生成 `box`、`plane`、`cylinder` 三种单位几何体，尺寸定义见 `docs/world-schema-v0.md`。每个实体按 `position / rotationDegrees / scale` 变换后绘制。
4. **深度**：启用深度缓冲，前后遮挡正确。
5. **光照**：朗伯漫反射（`sun` 方向光，光线行进方向为 `sun.direction`，法线与 `-direction` 点乘）+ `ambient` 环境光。颜色以 sRGB 写在文件里，着色在线性空间计算，输出转回 sRGB；不需要色调映射。公式建议：
   `L = colorLinear × (ambient.color × ambient.intensity + sun.color × sun.intensity × max(dot(N, normalize(-sun.direction)), 0))`，结果 clamp 到 0..1 再转 sRGB。
6. **雾**：世界文件提供 `fog` 时启用指数平方雾：`f = 1 - exp(-(density × distance)^2)`，用 `fog.color` 与线性空间颜色混合；未提供则无雾。
7. **材质图案**：`material.pattern` 为 `checker`（两阶明暗棋盘）或 `grid`（暗色格线），以 `material.patternScale` 为单元尺寸，在实体局部空间计算。`none` 为纯色。具体对比度由实现者定，但必须肉眼可辨且不喧宾夺主。
8. **背面剔除**：可选；若开启，`plane` 的法线朝向为 +Y（单面），文档需说明。
9. 每个实体一次 draw call 即可（M0 不要求实例化）；最多 500 个实体不得崩溃。

## 6. 交互要求（第一人称飞行相机）

- 点击画布 → 请求鼠标锁定（Pointer Lock）；移动鼠标 → 偏航/俯仰（俯仰限制约 ±89°）；`Esc` 释放鼠标（浏览器默认行为即可）
- `W A S D`：沿视线方向前进/后退/左右平移（水平方向即可）；`Q / E`：沿世界 Y 轴下降 / 上升
- `Shift`：加速（例如基础 4 m/s，加速 12 m/s）
- `R`：把相机恢复到世界文件声明的 `camera.position / target / fovDegrees`（热重载后也按重置键恢复新世界的相机）
- 帧循环用 `requestAnimationFrame`，`dt` 需要 clamp（例如 ≤ 0.1s），避免切后台回来瞬移
- 相机状态只存在于运行时，不写回世界文件；世界更新（热重载）不打断当前相机

## 7. 加载、校验与错误处理

- 解析失败（非法 JSON / 顶层不是对象）→ `PARSE_ERROR`
- 字段不合法（缺失、类型错、越界、枚举错、未知字段）→ `SCHEMA_ERROR`，带字段路径
- 语义错误（重复 id、`sun.direction` 为零向量、相机 position 等于 target、schemaVersion 不支持等）→ `SEMANTIC_ERROR`
- 错误对象结构、路径格式、允许的字段与范围：见 `docs/world-schema-v0.md`
- 一次校验最多收集 50 条错误，尽量一次给全，而不是修一个报一个
- 首次加载失败：页面显示清晰的错误面板（标题 + 每条 `路径: 说明`）+ 重新加载按钮；不得白屏或抛出未捕获异常
- 热重载遇到坏文件：显示错误面板，**保留上一份有效世界继续渲染**；文件修好后自动恢复并隐藏错误
- 没有 WebGPU（`navigator.gpu` 不存在、拿不到 adapter/device）：显示可读的中文提示（建议用最新版 Chrome / Edge，并确认硬件加速开启），不留白屏
- 窗口 resize：画布跟随并正确重建尺寸相关资源（深度纹理等），不拉伸变形

## 8. 热重载（仅开发模式）

- 仅当 `import.meta.env.DEV` 为真时启用；生产构建不轮询
- 每 1000ms（±）用带 cache-buster 的请求重新取世界文件文本；与上次文本不同则重新解析 + 校验
- 合法 → 用新 World 替换渲染数据（相机保持不动，不重置位置/朝向）；非法 → 显示错误、保留旧世界
- 从保存文件到画面更新应在约 2 秒内
- 不要因为 HMR 导致整页刷新、相机丢失

## 9. 界面（HUD）

- 纯 HTML/CSS，本地资源、无外部字体；风格克制、干净（深色半透明小面板即可）
- 左上：`Worldloom · M0` + 当前世界 `meta.name`
- 左下：操作提示（点击画面开始、WASD/QE/R/Esc）
- 屏幕中央或顶部：错误面板（有错误时出现，可滚动，最多显示 50 条）
- 加载中、WebGPU 不支持：各自的可读状态提示
- 使用稳定 id 或 `data-testid` 便于后续自动化（例如 `hud-root`、`error-panel`、`status-message`）

## 10. 默认世界 `worlds/tower-floor-01.world.json`（原创）

- 遵守 `docs/world-schema-v0.md`，通过自身校验器
- 设定：**一座浮空塔的第一层**（原创；不得出现任何第三方作品名词）。用 `box / plane / cylinder` 搭出：带石砖/棋盘图案的主平台、若干立柱、一段台阶或高台、门拱或塔基、远处漂浮的碎块/岛影；暖色低角度阳光 + 冷色天空与雾
- 建议 30–120 个实体，讲究构图与氛围，而不是「一个调试用的大方块」
- 初始相机能一眼看到主体（平台、柱子、远景层次），不要对着墙或地底
- 实体 id 使用可读的英文小写标识（如 `main-platform-01`、`pillar-ne-01`）

## 11. 测试与验证

- 单测（Vitest）至少覆盖：
  - `validate`：合法文件通过；缺字段、类型错、越界、枚举错、未知字段、非法 JSON、重复 id、零向量、相机重合、schemaVersion 不支持、实体数上限；字段路径正确；默认值生效
  - `math`：mat4 乘法/单位阵、perspective、lookAt、欧拉旋转 + 平移缩放组合的已知值断言；vec3 归一化/点乘
  - 可选：相机移动/重置的纯逻辑测试
- `npm.cmd run typecheck`、`npm.cmd run test`、`npm.cmd run build` 必须全绿
- 纯逻辑测试若无法覆盖 WebGPU，可把渲染部分做成少量、显式的胶水代码；不要为此引入重型测试框架

### 11.1 人工验收清单（制作人会在浏览器里逐条点）

1. `npm.cmd install` 成功；`npm.cmd run dev` 启动后打开页面能看到画面（不是白屏/报错）
2. 能看到原创浮空塔场景：至少 3 种几何体、天空渐变、阳光明暗、有雾、前后遮挡正确
3. 点击画面后鼠标被锁定，移动鼠标能环顾四周；`Esc` 能释放
4. `WASD`、`Q/E`、`Shift`、`R` 都生效
5. 用编辑器把世界文件里某个实体的 `color` 或 `position` 改一下并保存 → 约 2 秒内画面变化，相机位置不被重置
6. 故意把 JSON 改坏（例如删掉一个逗号，或把 `scale` 改成一个字符串）并保存 → 页面出现中文字段级错误，上一帧场景还在；改回去后错误消失、画面恢复更新
7. `npm.cmd run build` 成功，`npm.cmd run preview` 打开的页面也能正常加载世界（无热重载是正常的）
8. `npm.cmd run typecheck`、`npm.cmd run test` 通过
9. 浏览器控制台无未捕获异常（除故意制造的世界文件错误会打印错误数组）
10. 把整个仓库搜索一遍：没有本机密钥、没有第三方引擎依赖、没有第三方 IP 名词

## 12. 交付物清单

- 可运行的代码 + 配置文件（`package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`src/`）
- `worlds/tower-floor-01.world.json`
- 测试文件
- 更新后的 `README.md`（准确可照做的快速开始、浏览器要求、操作说明）
- 更新后的 `CHANGELOG.md`
- 更新后的 `docs/STATUS.md`（按 `docs/WORKFLOW.md` 的 Handoff 格式；逐条列出验收项结果与未验证项）
- 至少一个本地 git commit（Conventional Commits 风格）

## 13. 给实现者的提醒

- 先让整条链路跑通（空白天空 + 一个方块 + 校验 + HUD），再逐步加几何体、光照、雾、图案、默认世界。每步保持可运行。
- WebGPU 细节（顶点布局、uniform 对齐、depth texture、sRGB view）容易踩坑；用清晰的小模块 + 显式注释，避免「魔法」。
- 如果某个验收项做不到（例如本机无法启动浏览器），**不要假装做了**：在 STATUS 里如实写明「未能人工验证」并说明原因。
- 你只负责 M0。做完就停，把后续（M1 物理/碰撞/编辑等）留给制作人决定。
