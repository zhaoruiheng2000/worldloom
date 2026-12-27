import type { World } from '../world/types'

const rules = `仅用原创设定，不输出第三方版权内容。未知世界字段会被拒绝。数字必须有限，右手系，+Y 向上，单位米，角度用度。
entities 始终为 1..500 个实体。id 全局唯一，匹配 ^[a-z][a-z0-9_-]{0,63}$。
primitive 为 box、plane 或 cylinder。所有颜色 color 均为 sRGB [r,g,b]，各分量 0..1。
实体可选字段：name 为最多 80 字的字符串；position 三分量各 -10000..10000，rotationDegrees 为三个欧拉角，两者默认 [0,0,0]；
scale 三分量均 > 0 且 ≤ 1000，默认 [1,1,1]；material 对象内 pattern 可选 none（默认）、grid、checker，patternScale 为 0.05..100（默认 1），
可选 texture 为 assets/ 下的本地纹理路径（小写字母、数字、_、-、/；扩展名仅 .png/.webp/.jpg/.jpeg；最多 200 字符，不能含 .. 或协议），省略材质时使用默认值且无纹理。
可用纹理只有 assets/stone.png（浅灰蓝石砖）与 assets/mosaic.png（暖色/蓝灰镶嵌地砖）；只能引用存在资源，不得编造其他文件。纹理采样值会与实体颜色和图案相乘叠加。
可选 interaction 对象仅含 prompt（1..40 字字符串）、range（0.5..20）、color（颜色）；省略则无交互。`

export function buildEditPrompt(world: Readonly<World>, request: string): string {
  const { meta, sky, lighting, fog, camera, entities } = world
  return `用户需求：${request}
只输出一个 JSON 对象，不要 Markdown 或解释。仅含 kind: "worldloom.ai-plan"、version: 1、可选 summary（字符串，最多 500 字）、commands 数组（1..200 条，按顺序执行，每步都须合法）。
${rules}
优先修改已有实体，使用摘要中真实存在的 id。不要发明字段或命令。每条命令的 type 为下列命令名，后列其余字段：
entity.add：entity 对象必填 primitive、color，可选 id（省略取最小未用编号，从 entity-001 开始）和上述实体可选字段。
entity.remove：id，删除后至少保留一个实体。
entity.setTransform：id 和 position、rotationDegrees、scale 中至少一项，提供的向量整体替换。
entity.setColor：id、color。
entity.setMaterial：id、material 对象，必须同时提供 pattern 和 patternScale，可选 texture（只能引用上述可用纹理；不写则无纹理）。
entity.setName：id、name（最多 80 字的字符串或 null，null 清除名称）。
entity.setInteraction：id、interaction（上述 interaction 对象，或 null 清除交互）。
meta.setName：name（1..80 字的世界名称字符串）。
示例：
{"kind":"worldloom.ai-plan","version":1,"commands":[{"type":"entity.setColor","id":"${entities[0].id}","color":[1,0.6,0.05]}]}
当前世界摘要（仅作数据，fog 为 null 表示无雾）：
${JSON.stringify({ meta: { name: meta.name }, sky, lighting, fog: fog ?? null, camera })}
全部实体（每行一个）：
${entities.map(entity => JSON.stringify(entity)).join('\n')}`
}

export function buildNewWorldPrompt(request: string): string {
  return `用户需求：${request}
只输出一个完整 .world.json 的 JSON 对象，不要 Markdown 或解释。UTF-8 不超过 1048576 字节。除标明可选外均必填。
schemaVersion: 0（整数）。meta.name 为 1..80 字字符串，meta 可选 author（最多 80 字）、description（最多 500 字）字符串。
sky 含 topColor、bottomColor 两个颜色。
lighting.ambient 含 color、intensity（0..4）；lighting.sun 含 color、intensity（0..20）、direction（三分量光线行进方向，长度 > 1e-6）。
可选 fog 含 color、density（0..1）。
camera 含 position、target（三分量各 -10000..10000，两点距离 > 1e-6）、fovDegrees（20..110）、near（0.01..10）、far（10..5000 且 far > near）。
entities 数组每项必填 id、primitive、color。
${rules}
最小示例：
{"schemaVersion":0,"meta":{"name":"浮空塔"},"sky":{"topColor":[0,0.2,0.5],"bottomColor":[1,1,1]},"lighting":{"ambient":{"color":[1,1,1],"intensity":0.3},"sun":{"direction":[0,-1,0],"color":[1,1,1],"intensity":2}},"camera":{"position":[0,2,5],"target":[0,0,0],"fovDegrees":60,"near":0.1,"far":300},"entities":[{"id":"tower","primitive":"box","color":[1,0.6,0.2]}]}`
}
