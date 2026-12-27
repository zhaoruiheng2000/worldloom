# AI 原生游戏引擎 / 世界运行时 —— 领域调研

> 调研日期：2026-12-27　｜　调研人：DSH（与项目发起人共同）
>
> 说明：本笔记记录的是"与我们的方向（自研引擎内核 + 世界即数据 + AI 可生成可编辑的虚拟世界）"直接相关的公开项目、论文与社区入口。
> 网络抓取过程中部分仓库原文未能完整读取（连接不稳定），凡是只来自搜索快照、未能读源码的，均在条目里标注了「待核实」。

---

## 一句话结论

这个方向**不是无人区**，但也没人把「AI 原生 + 自研原生渲染内核 + 开放世界协议 + 可编辑可复现」这四件事同时做成。
现有力量分成四层：**神经世界模型**（生成画面）、**Agent 编码**（生成游戏代码）、**数据化世界内核**（世界包 + 运行时）、**工具目录/评测**。我们的第一颗螺丝（World → Frame 的原生运行时）正好落在第 3 层，而且可以与第 1、2 层互相借力。

---

## 一、可以直接加入 / 对标 / 合作的开源项目

### 1. The Seed —— 开源虚拟世界核心引擎（最值得加入的社区）
- 仓库：https://github.com/waterdolphinkiller/the-seed
- 标签：MIT / CC BY-SA 4.0 双许可；「纯核心引擎 × 独立世界包（World-Packs）」双层架构；零第三方 IP（IP 防火墙）。
- 内容：11 个 Python SDK 套件（`theseed-*`，Python 3.11+）、`seed` / `seed-mcp` CLI、MCP over HTTP / Docker、Web3D 运行时（Three.js：`glb-rig-loader.js`、`pbr-weathering.js`、`optical-vfx.js` 等）、10+1 个世界模板、world-pack schema 校验器、跨世界角色转换协议（Seed Nexus）、开放 RFC 治理与贡献者荣誉。
- 社区：Discord（README 中：https://discord.gg/B5aDevWKFs）、开放 RFC（`rfcs/0000-template.md`）、`CONTRIBUTING.md` 列出四类可认领方向（Web3D/WebGPU 渲染、内核与协议、工具链校验、孵化世界包）。
- 已登记世界包：`#001 waterdolphinkiller/sao-100-floors`（SAO 百层同人、浏览器 3D demo）、`#002 kttcat/ProjectGO`（Townplace）。
- 活跃度（本地浅克隆观察）：仓库 369 个受版本控制文件，最近一次提交是 `github-actions[bot]` 的自动同步（2026-12-26）；贡献者名单里目前只有 2 位署名建筑师（发起人 + 第一笔 PR 的 HentaiP）。→ **项目真实、文档体系完备、治理开放，但社群规模还小，属于早期项目**，这是加入的好时机，也说明不能只靠它。
- 与我们方向的契合点：它已经把「世界即数据、世界包可校验、跨世界互通、AI 可读」做成了规范；缺的是一颗**原生高性能渲染内核**（目前 Web3D 层是几个 Three.js 模块）和一个**强大的 AI 生成/编辑层**。我们的螺丝正好补位，而且它的 `world-pack.yaml` 可以直接成为我们加载器的第一个真实输入格式。

### 2. sao-100-floors —— SAO 百层同人世界包 + Cardinal 运行时 RFC（直系先行者）
- 仓库：https://github.com/waterdolphinkiller/sao-100-floors
- 定位：The Seed 的 World-Pack #001，非商业同人共创造百层浮空城动作 RPG，已有 28+ 层点亮与浏览器 3D 实机 demo。
- 关键讨论：RFC 0002「Cardinal runtime layer」
  https://github.com/waterdolphinkiller/sao-100-floors/blob/main/rfcs/0002-cardinal-runtime-layer.md
  提议把 Cardinal 做成**无画面的独立权威服务**（HTTP / WebSocket），文字界面、网页、Three.js demo、聊天机器人都接同一个权威来源；模型端只要求 OpenAI 兼容接口，本地（llama.cpp / Ollama / vLLM）或云端皆可，不绑定供应商。
- 值得关注：这与我们「确定性运行时 + AI 只是生成器、不是运行时依赖」的思路高度一致，可以在该 RFC / Issue 下参与讨论。同人 IP 放在独立世界包、核心保持干净——也是我们该学的结构。

### 3. OriEra 世界引擎 —— AI 原生 11 层开放世界运行时（最接近的同题者）
- 仓库：https://github.com/OriEra-engine/engine
- 自述：AI-native、mixed-reality、self-evolving open world engine；11 层架构；5 平台（PC / Mobile / Web / AR / BCI-reserved）；Rust crate 工作区；「AI 是引擎系统，不是应用代码」。
- 社区：GitHub Discussions（中英文）、中文微信群/飞书群（见其 `docs/OPEN_SOURCE_GUIDE.en.md`）。
- 活跃度：文档对应 v0.3.0（2026-10），仓库已有 v0.12 / v0.13 tag，开发很快；但目标极大、早期项目，需读代码评估成熟度。→ **适合去 Discussions 交流、观察、找合作点（例如渲染/世界数据契约），不建议一上来深度绑定。**（待核实：README 原文与 star 数）

### 4. tpt-nova —— Rust + wgpu 的 AI 原生 ECS 实时引擎（技术栈最像我们）
- 仓库：https://github.com/tpt-solutions/tpt-nova
- 自述：AI 原生、ECS 的实时引擎，把 AI 生成的视觉媒体（video / images / meshes / Gaussian splats）包成可交互、物理驱动、确定性的游戏对象；crate 含 `tpt-nova-render`（wgpu renderer，cube/PBR/sprite/post/offscreen）、`tpt-nova-export`（`.novapack` 资源打包、内容寻址的 driver bundle）；有 `AGENTS.md` / `docs/AGENT_PROTOCOL.md` 给 AI Agent 做 onboarding；带 "Vibe GUI" 编辑器。
- 意义：证明「Rust + wgpu + 确定性 + AI 媒体接入」这条路已经有人走，而且同样强调 Agent 友好。可作为技术参照或潜在合作/贡献对象。

### 5. Machines at Play —— 用 Rust 重做「给编程 Agent 用的虚幻引擎」
- 官网：https://machinesatplay.com　｜　Show HN：https://hn.algolia.com/?q=Show%20HN%3A%20Remaking%20Unreal%20engine%20in%20Rust%20for%20coding%20agents （item 49234818，约 2026-10）
- 自述（HN）：多人 3D 游戏引擎，面向 Codex / Claude Code；「重建没有编辑器的虚幻引擎」，编辑器就是文件/文件夹/命令行，正合 Agent 工作方式；Rust，MIT 开源，支持 wasm，使用 avian 物理；生成 `<name>.machinesatplay.com` 链接；示例游戏 pubg.machinesatplay.com。
- 讨论热度：3 points，1 comment —— 很早期，但方向宣言与我们几乎同题。
- 待核实：开源仓库地址（此网络环境未能打开 GitHub 搜索/官网详情），需从 HN 帖或官网确认具体 repo 与贡献方式。

### 6. OpenGame —— 开源 Agentic 游戏生成框架（CUHK MMLab）
- 仓库：https://github.com/ai-game-making-lab/OpenGame　｜　论文：https://arxiv.org/abs/2604.18394
- 自述：首个专门做端到端 Web 游戏生成的开源 Agent 框架；核心是 Game Skill（Template Skill 生长项目骨架 + Debug Skill 维护已验证修复协议）与游戏专用代码模型 GameCoder-27B（继续预训练 → SFT → 可执行性奖励 RL）；评测 OpenGame-Bench（无头浏览器执行 + VLM 打分：Build Health / Visual Usability / Intent Alignment）；150 个 prompt 上 SOTA。
- 技术形态：Node 20+，headless CLI，`opengame -p "..." --yolo`，输出 Phaser / three.js / Canvas 的 Web 游戏；模型走 OpenAI 兼容接口；素材/音频/视频 provider 各自独立配置。
- 行业讨论：Yahoo Tech 报道提到开发者质疑「demo 惊艳，但想看到基于 playtest 反馈的迭代，而不是 one-shot 生成」——这正好说明**确定性运行时 + 可迭代编辑**的价值。
- 与我们：不是引擎，是「AI 生成层」的当下最强开源代表，将来可以直接合作/接入。

### 7. GameAnything —— 从任意灵感生成可玩游戏世界（Agentic）
- 论文：https://arxiv.org/abs/2611.29238　｜　代码：github.com/AetherLabsAI/GameAnything　｜　基准：github.com/AetherLabsAI/GameAnything-Bench
- 要点：开源 Agent 平台，把多模态灵感变成现有游戏的可玩扩展；编码 Agent + 独立的 playtesting critic + 持久化开发状态 + 可复用经验记忆；强调持续迭代。
- 与我们：同样是「AI 生成层」，其「独立 playtest critic」思路值得借鉴。

### 8. WhiteTowerAI/ohmygame —— 开源 AI 游戏工作室（资产层）
- 仓库：https://github.com/WhiteTowerAI/ohmygame
- 一个画布生成并管理图像 / 视频 / 3D 模型 / 动画 / 语音 / 音效 / 音乐；官方插件覆盖 Godot、Unity、Unreal、Blender、Aseprite、Tiled、TapTap Maker。
- 意义：素材生成层已有开源玩家，我们不必重造；可以把它当成未来世界包素材管线的候选组件。

---

## 二、论文与研究前沿（世界模型 / 可编辑 / 可共享）

1. **GameNGen — Diffusion Models Are Real-Time Game Engines**（ICLR 2025）
   https://proceedings.iclr.cc/paper_files/paper/2025/hash/b71ecea210f7159f31e46631fe5c838f-Abstract-Conference.html
   首个完全由神经模型驱动的游戏引擎，在 DOOM 上实时交互，单 TPU 20 fps，可稳定多分钟连续游玩。→ 证明「神经世界模型」路线可行，但它是训练出来的单一游戏、不可编辑世界结构。

2. **Genie 3**（Google DeepMind，2025-08-05）
   https://deepmind.google/blog/genie-3-a-new-frontier-for-world-models/
   通用世界模型，生成可实时交互的环境（搜索结果显示 720p / 24fps、分钟级一致性，闭源，后有 Project Genie）。→ 方向震撼，但离开源、可编辑、可做工具还很远。

3. **Multigen / Integrating Level-Design for Editable, Shared Worlds in Diffusion Game Engines**（Google，2026）
   https://research.google/pubs/integrating-level-design-for-editable-shared-worlds-in-diffusion-game-engines/
   作者：Po Ryan, David Zhang, Amir Hertz, Gordon Wetzstein, Neal Wadhwa, Nataniel Ruiz（另有 Multigen, arXiv:2603.06679）。给扩散游戏引擎引入显式外部记忆，分解为 Memory / Observation / Dynamics 模块，让世界可复现、可编辑、可多人共享影响。→ 学界也认定「可编辑 + 可复现 + 共享」是痛点；而我们的数据化世界天生就有这些。

4. **AlayaWorld: Long-Horizon and Playable Video World Generation**（Alaya Lab，arXiv:2607.06291）
   https://ar5iv.labs.arxiv.org/html/2607.06291
   面向可交互生成世界的全栈开源框架，支持自由导航、战斗、施法、召唤怪物等长时程交互。→ 开源视频世界模型方向代表；但据 Zenodo 综述，强开源模型需要 H100 级机器。

5. **HunyuanWorld-1.0**（Tencent）
   从文字或图像生成可探索、可交互的 3D 世界；Awesome 列表记录约 3.0k stars，2026-04 仍在推送。→ 3D 世界生成的代表性开源项目，可关注其产出如何接入我们的资产管线。

6. **Running Persistent AI Worlds**（Lachlan Bremner，Zenodo，第二版 2026-10-10，doi:10.5281/23558245）
   https://zenodo.org/records/23558245
   对多智能体、持续学习、涌现行为的综述与批判性回顾；给出的例子很清醒（如某类评测中钻石出现率 0.7%、铁镐 29%），并指出强开源世界模型算力门槛。→ 提醒我们别被演示迷惑，确定性、可测试的运行时是长期价值。

7. **OpenGame / GameAnything**（见上文）——「Agent 生成游戏」方向的两篇 2026 代表作，都带自己的 benchmark。

---

## 三、目录、社区与曝光渠道

- **awesome-ai-game-dev-tools**：https://github.com/ratacat/awesome-ai-game-dev-tools
  只收 100+ stars 且近一年有推送的开源仓库、每日刷新，覆盖游戏生成 / 世界模型 / 关卡生成 / 解包重混等。→ 我们做出东西后可以提 PR 收录（通常要求 star 数门槛，需要先有社区认可）。
- **AI GameDev Tools 目录**（sephirxth）：站点 https://ai-gamedev-tools.vercel.app ，带 170+ 工具和 MCP 检索；其 GitHub 仓库 `sephirxth/ai-game-engine-atlas` 在本次检索时返回 404、Pages 镜像也 404，**待核实是否更名或下线**，不要作为唯一依据。
- **Hacker News**：Machines at Play 的 Show HN 帖（item 49234818）说明 HN 是这类「重做引擎给 Agent 用」叙事的第一讨论场；发 Show HN 是让极客圈看见的直接方式。
- **Reddit r/aigamedev**：AI 游戏开发讨论活跃区，适合后续发布进展与收集反馈（本次搜索未锁定具体热帖）。
- **The Seed Discord**：discord.gg/B5aDevWKFs（最直接的同行社群）。
- **OriEra GitHub Discussions**：中英文 RFC / 提问入口。
- **OpenGame / GameAnything 的 GitHub**：可开 Issue / Discussion 讨论接入与评测合作。
- GitHub 上更"火"的 Agent 游戏工具（例：`Donchitos/Claude-Code-Game-Studios`，约 4.4 万 stars；`rehan-remade/universal-modder`，约 1 万 stars）大多是**在 Godot / Unity / Unreal 之上编排 Agent**，而不是造自己的 AI 原生内核——这既说明需求巨大，也说明「内核级」玩家稀缺。

---

## 四、对我们定位的启示：空位在哪

| 层次 | 代表 | 强项 | 缺口 |
|---|---|---|---|
| 神经世界模型 | Genie 3、GameNGen、AlayaWorld、HunyuanWorld | 生成逼真/实时画面 | 贵、闭源或重算力、难编辑、难结构化、难复现 |
| Agent 编码 | OpenGame、GameAnything、ohmygame、Claude-Code-Game-Studios | 把意图变成代码/素材 | 依附现有引擎/Web 栈，不拥有持久化世界内核 |
| 数据化世界内核 | The Seed、OriEra、tpt-nova、Machines at Play | 结构化、可校验、Agent 友好 | The Seed 偏规范 + Web3D；其余多为早期 Rust 项目，尚未形成统一协议与生态 |
| 工具/评测 | awesome 列表、OpenGame-Bench、GameAnything-Bench | 曝光与衡量 | —— |

**我们的空位**：一个**开源、原生、AI 原生**的世界运行时——用 Rust + wgpu 做真正的渲染内核，以版本化世界数据契约为第一公民（校验 / 确定性 / 热重载 / 可编辑 / 可复现），让 AI 生成、人类编辑、工具链验证共享同一份世界数据；并用「世界包」把同人 IP 与干净内核隔离。
用它去**补 The Seed 生态缺的原生内核**，而不是另起一个封闭王国。

---

## 五、建议的行动清单

### 加入（先潜水后发帖，不必立刻押注任何一家）
1. 进 **The Seed Discord**，读 `GOVERNANCE.md`、`AI_COLLABORATION.md`、`ARCHITECTURE.md`，在 Discussions/Issue 自我介绍，说明我们要做「Rust + wgpu 的原生世界运行时，兼容 The Seed 的 world-pack 契约」，问是否有人在做 / 愿意共同定义接口。
2. 去 **sao-100-floors RFC 0002** 下留言：我们认同「无画面权威服务 + 模型可换本地」的方向，愿意提供原生渲染端/运行时实现。
3. 到 **OriEra Discussions** 发一条简短介绍并交流架构（同为中文团队、同为 Rust 11 层、同为 Agent 优先）；先读代码再谈合作。
4. 通过 HN 帖/官网联系 **Machines at Play**（若其开源仓库确认可参与，这是技术栈最近的伙伴/参照）。
5. 关注 **OpenGame / GameAnything** 的 benchmark 与接口，未来把我们的运行时接成它们的"可玩化后端"之一。

### 公开（从第一颗螺丝起就公开开发）
1. 第一步就建公开 GitHub 仓库：MIT 或 Apache-2.0；中英双语 README；一句定位 + 一张架构图 + 一条命令跑通 demo + 30 秒演示 GIF/视频。
2. 第一版就实现「读世界文件 → 渲染」，并优先支持 **The Seed `world-pack.yaml` / 简化世界文件**，一出生就能进现成生态（登记 ECOSYSTEM、Discord 展示、RFC 引用）。
3. 发布节奏：GitHub Release + Show HN + r/aigamedev + The Seed Discord + 中文社区（V2EX / 知乎 / B站）；给 `awesome-ai-game-dev-tools` 提 PR（等 star 过门槛）。
4. 内容主打差异点：「**同一份世界文件，人可改、AI 可改、引擎可校验、画面即时呈现**」——用对比视频说话。
5. 治理照抄成熟做法：公开 Roadmap、RFC、Good First Issues、贡献者指南；核心仓库严守 IP 防火墙，SAO 同人内容放独立世界包。

### 边界
- 不把任何单一社区当唯一归宿；先做出可运行、可验证的螺丝，再谈归属与合并。
- 不做「纯神经生成」的豪赌（不属于我们的第一颗螺丝，也不适合 5060 本地机）；把世界模型当未来可插拔的生成后端。

---

## 六、本次调研的核实状态

- 已读到完整 README / 源码结构：**The Seed**（本地克隆，369 文件）、**OpenGame**（GitHub README 全文）。
- 已读搜索摘要与项目自述页：OriEra、tpt-nova、Machines at Play、ohmygame、sao-100-floors、GameNGen、Genie 3、Google 2026 论文、AlayaWorld、GameAnything、Running Persistent AI Worlds、awesome-ai-game-dev-tools。
- 未能核实：Machines at Play 开源仓库具体地址；`sephirxth/ai-game-engine-atlas` 仓库（404）；部分项目 star 数与最新提交时间（未联网读取完整元数据）。
- 建议在首次正式引用/发帖前，逐个再打开一次原始链接确认。
