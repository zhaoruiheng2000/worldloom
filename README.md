# Worldloom（织界）· 工作名

> 一个开源、AI 原生、数据驱动的 3D 世界运行时。  
> **世界是一份 JSON；引擎把它变成能走进去的画面；任何 AI 都能读懂、修改、验证它。**

当前里程碑：**M1a「WorldStore 与命令层」**（待评审）。页面沿用 M0 漫游操作，编辑器 UI 留到 M1b。

## 是什么

- 世界由纯文本 `*.world.json` 描述（相机、光照、天空、雾、实体），可读、可校验、可被 AI 生成和修改。
- 引擎用 TypeScript + 原生 WebGPU/WGSL 自研，运行时零第三方依赖。
- 确定性、可复现、无运行时 AI 依赖；同一份世界 + 同一相机 = 同一画面。

## 快速开始

> 开发环境需要 Node.js 24（已验证 v24.21.0）。Windows 上请使用 `npm.cmd`。

```powershell
npm.cmd install
npm.cmd run dev
```

然后用 Chrome / Edge 打开终端提示的地址（默认 `http://localhost:5173`）。

请用启用硬件加速的最新版桌面 Chrome 或 Edge，通过 localhost 访问。直接双击 HTML 无法加载世界。

> 若访问 npm 官方源不稳定，可在你自己的机器上临时使用镜像：`npm.cmd install --registry=https://registry.npmmirror.com`（`package-lock.json` 保持官方源，不要改成镜像地址）。

## 检查与静态预览

```powershell
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
npm.cmd run preview
```

预览默认打开 http://localhost:4173/ 。若端口被占用，以终端输出为准。Vite 将 `worlds/` 作为 publicDir，开发和预览都从站点根目录读取 `/tower-floor-01.world.json`。构建会将世界复制到 `dist/`，预览不轮询，修改后需重新构建并刷新。

## 操作（M0）

- 点击画面锁定鼠标，移动鼠标环顾；`Esc` 释放鼠标
- `W A S D` 飞行移动，`Q / E` 下降 / 上升，`Shift` 加速
- `R` 回到世界文件声明的初始相机

## 校验与热重载（M0）

- 编辑 `worlds/tower-floor-01.world.json`，例如将 `heart` 的 color 改为 `[1, 0.12, 0.08]`。保存世界文件后，开发模式下约 2 秒内画面自动更新
- 文件写错时，页面显示字段级错误，并保留上一份有效世界。修好后自动恢复，首次加载失败也可点“重新加载”
- 热更新保留当前视角，按 R 使用最新相机。平面单面可见，局部法线为 +Y，图案按缩放后的局部米数计算。字段规则见 [世界契约](docs/world-schema-v0.md)

## 给 AI 协作者

所有 AI 请先读 [`AGENTS.md`](./AGENTS.md)，再按里面的阅读顺序执行。

## 许可

MIT（见 `LICENSE`）。示例世界为原创设定，不含任何第三方作品元素。
