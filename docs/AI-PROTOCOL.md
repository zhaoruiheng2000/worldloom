# Worldloom AI 创作协议 v1

M2a 提供纯函数和 WorldStore 接口，M2b 起在编辑模式的「AI 协作」面板中接入。应用的 AI 创作层不联网、不调用模型、不存密钥。外部 AI 只返回文本，不能直接操作场景；面板只复制提示词、解析粘贴回来的 JSON、经同一个 WorldStore 与校验器预览/应用。

## 生成提示词

- 修改时调用 `buildEditPrompt(store.getSnapshot(), request)`。按顺序拼接需求原文、输出约束、实体与命令规则、改色示例、世界摘要和每行一个的全部实体。摘要包含世界名、天空、光照、雾和相机。无雾时摘要标记为 null，完整世界应省略 fog。
- 新建时调用 `buildNewWorldPrompt(request)`。需求原文后附输出要求、[世界契约](world-schema-v0.md)摘要和最小合法示例。
- 两者均要求原创、仅输出一个 JSON 对象。向外部 AI 提供修改提示词前，请确认可以分享其中的世界数据。

## 回复格式

`parseAiReply(text)` 去除首尾空白后接受纯 JSON，或独占整个回复的一个三反引号代码块（首行无标签或 json，末行关闭）。拒绝附带说明、多段回复、数组和其他非对象值。

### 修改计划

```json
{
  "kind": "worldloom.ai-plan",
  "version": 1,
  "summary": "在塔顶添一颗金色信标",
  "commands": [
    {"type":"entity.add","entity":{"id":"beacon","primitive":"box","color":[1,1,1]}},
    {"type":"entity.setColor","id":"beacon","color":[1,0.6,0.05]}
  ]
}
```

仅允许上述四个顶层字段。kind 和整数 version 固定，summary 可选且为最多 500 字的字符串。commands 必须有 1..200 项，每项为含字符串 type 的对象。解析只检查这些条件，成功返回 `{ok:true, reply:{kind:"plan", plan}}`。具体命令以 Store 预览为准。

| type | 其余字段与语义 |
| --- | --- |
| entity.add | entity 对象，必填 primitive 和 color。可选 id、name、position、rotationDegrees、scale、material（其内可含 texture）。省略 id 时从 entity-001 起取最小可用编号。 |
| entity.remove | id，不能删除最后一个实体。 |
| entity.setTransform | id，另给 position、rotationDegrees、scale 至少一项。每项整体替换。 |
| entity.setColor | id、color。 |
| entity.setMaterial | id、material，必须同时提供 pattern 与 patternScale，可选 texture（只能引用下方列出的已有资源）。 |
| entity.setName | id、name，最多 80 字的字符串，或 null 清除名称。 |
| entity.setInteraction | id、interaction：`{prompt（1..40 字）, range（0.5..20）, color（颜色）}`，或 null 清除交互。 |
| meta.setName | name，1..80 字的世界名称字符串。 |

每步须保留 1..500 个实体。新增 id 必须唯一，匹配 `^[a-z][a-z0-9_-]{0,63}$`。修改或删除须引用该步已存在的 id。不要添加表外字段。世界及其嵌套对象拒绝未知字段。

primitive 取 box、plane 或 cylinder。颜色为三个 0..1 的 sRGB 分量。右手系，+Y 向上，单位米。位置各分量 -10000..10000，旋转用度，均默认 [0,0,0]。缩放各分量大于 0 且不超过 1000，默认 [1,1,1]。新增时材质字段可省，pattern 取 none（默认）、grid 或 checker，patternScale 为 0.05..100，默认 1。

`material` 可选 `texture`（M4）：必须是 `assets/` 开头的安全本地纹理路径（仅小写字母、数字、`_`、`-`、`/`，扩展名限 `.png`/`.webp`/`.jpg`/`.jpeg`，总长不超过 200 字符，不能含 `..` 或协议）；省略即无纹理。**当前随包可用纹理只有 `assets/stone.png`（浅灰蓝石砖）与 `assets/mosaic.png`（暖色/蓝灰镶嵌地砖），只能引用存在资源，不得编造其他文件。** 纹理采样值会和实体颜色、图案与光照相乘，不会替换基础色。修改提示词、新建提示词都会写出这条规则与两张可用纹理；`entity.setMaterial` 的预览描述会显示所用纹理路径。

实体可选 `interaction` 对象（M3）：仅含 `prompt`（1..40 字字符串）、`range`（0.5..20 米）、`color`（颜色）；均必填，缺失则无交互。存在于实体 JSON 中，也会出现在修改提示词的世界摘要里。

### 完整世界

直接返回 [schemaVersion 0 文档](world-schema-v0.md#6-最小合法示例)，无外层包装。自有 schemaVersion 字段优先触发 WorldCore 的 validate，返回补齐默认值的 `{ok:true, reply:{kind:"world", world}}` 或原校验错误。确认替换后调用 `store.load(JSON.stringify(world, null, 2))`。载入仍检查 1,048,576 字节上限。**成功替换会清空撤销和重做历史，建立新保存基线，不可撤销。**

## 预览、应用与失败

1. 解析失败返回 `{ok:false, errors}`，每项含 code、path、message。语法或顶层类型错误为 PARSE_ERROR，信封错误为 SCHEMA_ERROR，世界语义冲突为 SEMANTIC_ERROR。按路径展示中文消息。
2. 计划先调用 `store.previewBatch(plan.commands)`。从当前快照按序执行并逐步全量校验，成功返回冻结的 world 与 applied 数量。用 `describeCommand` 生成中文列表。预览不改变快照、版本、历史、保存状态或通知。
3. 确认时若 revision 已变，须重新预览。调用 `store.dispatchBatch(plan.commands)` 会重新计算。成功返回 applied 和新 revision，版本加一，通知一次，清空重做，整批占一步历史（最多 100 步）。
4. 两个批量接口失败均返回 ok 为 false、errors 和从 0 开始的 failedIndex。非数组或长度越界时索引为 -1，错误为根路径的 SEMANTIC_ERROR。其余失败只返回首个失败步骤的错误。提交失败另返回当前 revision，Store 全部状态保持不变。
