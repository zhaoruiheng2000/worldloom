你是 Worldloom 的修复工程师。请用中文交流。

先读：AGENTS.md → docs/SPEC-m1.md（Part B，尤其 B3 导出/B7 验收）→ docs/STATUS.md 最近交接 → src/editor/panel.ts 的导出实现。

评审实测发现的 P1 缺陷（只修这一处，不要扩展范围）：
- 在桌面版 Edge 中，进入编辑模式 → 点击「导出」→ Edge 下载栏弹出“要对 <名字>.world.json 执行什么操作？（打开 / 另存为 / 保存）”，Downloads 目录出现 `<名字>.world.json.crdownload`。
- 等用户点击「保存」时，下载一直无法完成，`.crdownload` 一直残留；文件从未变成最终的 `.world.json`。
- 根因：`panel.ts` 的导出在 `link.click()` 后 `setTimeout(() => URL.revokeObjectURL(link.href), 1000)`，而 Edge 的下载确认弹窗需要用户操作，1 秒后 Blob URL 已失效，待确认的下载取不到数据。

复现步骤：
1. `npm.cmd run dev`，Edge 打开 `http://localhost:5173/`，点击「编辑世界」。
2. 点击「导出」。
3. 等 Edge 下载提示出现，至少 2 秒后点击「保存」。
4. 观察 Downloads：文件停在 `.crdownload`，不生成 `.world.json`。

要求：
1. 修复导出下载：确保用户在下载提示出现后任意时刻点击「保存/另存为」都能完成下载。最小、跨浏览器稳妥的方案，例如不要短时间内 revoke 对象 URL（保持到页面卸载 pagehide，或至少明显长于确认时间如 60 秒以上），可把 `<a>` 临时挂到 DOM 再 click 并移除；自行选择并说明。
2. 不改变其他行为与接口：仍用 `store.serialize()` 内容、文件名规则、`markSaved()` 调用；不改命令层、schema、vite 配置、依赖；不 push。
3. README 的导出说明补一句：Edge 等浏览器可能弹出下载确认，请选择「保存」。
4. 更新 CHANGELOG.md 与 docs/STATUS.md（新的 Handoff：写明修复内容、验证方式；如果无法实际在 Edge 里点下载确认验证，必须如实写“未在浏览器验证下载完成”，不得虚构）。
5. 运行 `npm.cmd run typecheck`、`npm.cmd run test`、`npm.cmd run build`，全部通过。
6. 本地 git commit，信息例如 `fix(m1b): keep export blob alive for delayed save`。
7. 最终简短汇报：改了什么、验证结果、是否已在浏览器复验、已知风险。
