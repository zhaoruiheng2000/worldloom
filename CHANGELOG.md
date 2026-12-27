# Changelog

本项目遵循「一个任务一条记录」的轻量格式（日期 · 任务 · 说明）。

## 2026-12-27

- **M2a** 新增原子批量命令与只读预览、AI 计划和完整世界解析、命令描述、两类提示词及协议文档。新增 34 项测试，界面不变。

- M1b P1 修复导出时 Blob URL 过早失效导致 Edge 延迟确认后下载无法完成的问题。

- **M1b** 在主应用接入编辑模式、拾取高亮、属性与增删、撤销重做、导入导出和磁盘冲突保护，新增 11 项测试。

- **docs：** 建立 AI 协作地基（`AGENTS.md`、`docs/WORKFLOW.md`、`docs/STATUS.md`）与 M0 规格（`docs/SPEC-v0.0.1.md`、`docs/world-schema-v0.md`）。
- **docs：** 完成领域调研 `docs/research/ai-world-engine-landscape.md`，确定「浏览器优先的 WebGPU 世界运行时」为第一颗螺丝（ADR 0001）。
- **docs：** 写入 Codex 启动指令 `prompts/codex-kickoff.md`。

- **feat(m0)** 交付「第一帧」自研 WebGPU 渲染、浮空塔示例、飞行相机、严格校验、开发热重载、错误恢复与 32 项测试。规格中的版本错误分类已与原契约对齐。
- **review：** M0 技术评审通过（无 P0；待制作人验收），记录见 `docs/reviews/M0-review-2026-12-27.md`（含 3 张实测截图）。
- **accept(m0)：** 制作人验收通过（确认环顾正常）；闭环「世界文件 → 自研 WebGPU 画面 → 可编辑 → 可验证」。
- **fix(release)：** P1 锁文件下载地址全部由 npmmirror 改回官方 npm 源；P2 Vite `base: './'`，子路径部署（模拟 GitHub Pages `/worldloom/`）实测通过；新增 `.gitattributes` 统一行尾。
- **docs(arch)：** 新增 `docs/ARCHITECTURE.md` 与 ADR 0002——唯一主干（世界文档 + WorldCore + WorldStore 命令层）+ 可插拔能力层；`AGENTS.md` 增加「组合纪律」。下一颗承重螺丝提议为 M1「可编辑内核 + 最小编辑器」，待制作人确认。
- **feat(m1a)** 主应用统一由 WorldStore 管理世界，支持七条原子命令、冻结快照、100 步历史、保存基线和序列化往返。新增 27 项核心测试和 2 项运行时集成测试。
- **feat(m1b)** 最小编辑器：点选与青色高亮、属性面板、增删、撤销重做、导入导出、脏状态与磁盘热重载冲突保护；新增拾取/放置 10 项测试与热重载冲突运行时测试（共 72 项）。
- **fix(m1b)** 修复 Edge 延迟确认保存时导出卡在 `.crdownload` 的问题（不再在 1 秒后回收 Blob URL）；评审人复验延迟保存成功。
- **review(m1b)：** 技术评审通过（无 P0；P1 已修复），记录见 `docs/reviews/M1b-review-2026-12-27.md`（含 4 张实测截图）；待制作人验收。
- **accept(m1)：** 制作人验收通过（2026-12-27）。
- **feat(m2b)** 编辑模式新增「AI 协作」面板：用自带 AI 复制修改/新建提示词、粘贴 `worldloom.ai-plan` 或完整 `.world.json`、解析预览、批量应用（一步撤销）、整份替换警告与清空历史；预览随世界变化失效；不联网、不存 Key。HUD 标题更新为 M2。
- **feat(m3)** 游玩模式（第一人称步行、重力、AABB 碰撞、奔跑、跳跃、台阶自动抬升、坠落重生、出生点自动寻找可站立表面）；可交互实体（可选 `interaction` 字段、`entity.setInteraction` 命令、AI 提示词/协议同步、按 E 经 WorldStore 点亮心形）；新增 `src/play/` 纯逻辑与 17 项测试；HUD 标题 M3。
- **feat(m4)** 本地纹理资产管线：`material.texture` 可选安全路径、原创 `assets/stone.png` / `assets/mosaic.png` 与生成脚本、纹理缓存/白色回退、按纹理合并 draw run；WebGPU 方向光阴影（2048² depth32float、3×3 PCF、世界变化时重算）与轻量 Blinn-Phong 高光；编辑器「纹理」输入、AI 提示词/协议/预览同步、默认世界 19 个实体用上纹理；新增 32 项测试（共 155 项）；HUD 标题 M4。
- **docs(m4)：** 写入 `docs/SPEC-m4.md` 与 ADR 0003（本地纹理资产与可选 `material.texture`），同步世界契约、AI 协议、README 与路线图。
- **review(m4)：** 实现完成、自测通过（typecheck / 155 项测试 / build / Edge 实测纹理、阴影、编辑器/AI/游玩回归与 preview）；记录见 `docs/reviews/M4-review-2026-12-27.md`（含实测截图）；待制作人验收。
- **docs(m5)：** 写入 `docs/SPEC-m5.md` 与 ADR 0004（stored-ZIP `.worldpack` 传输容器、语义版本对比、静态子路径发布）；世界契约不变。
- **feat(m5)** 世界包与版本对比：零依赖 stored-ZIP 读写、manifest + SHA-256、自包含引用纹理、确定性导出、严格导入校验与错误路径；浏览器资产登记/对象 URL 覆盖与清理；编辑器新增「导出世界包」「导入 `.worldpack`」；版本对比（旧文件/世界包/磁盘版本，只读语义 diff 与过期提示）；新增 `src/package/`、`src/diff/`、`src/app/assets.ts` 与 18 项测试（共 173 项）；HUD 标题 M5。
- **review(m5)：** 实现完成、自测通过（typecheck / 173 项测试 / build / Edge 实测导出、导入、包内纹理覆盖、重导出、损坏包拒绝、缺纹理拒绝、版本对比与过期、AI 整份替换清理覆盖、游玩回归、preview 与 `/worldloom/` 子路径部署）；记录见 `docs/reviews/M5-review-2026-12-27.md`；待制作人验收。
- **chore(repo)：** 仓库公开到 GitHub（`zhaoruiheng2000/worldloom`，MIT），补齐仓库描述、主页与主题；更新 `AGENTS.md` 与 `docs/WORKFLOW.md` 到 M5 现状；新增 `.github/workflows/deploy-pages.yml`（Node 24 Actions，推送 `main` 自动 typecheck/test/build 并部署 GitHub Pages），线上 <https://zhaoruiheng2000.github.io/worldloom/> 实测可用。
