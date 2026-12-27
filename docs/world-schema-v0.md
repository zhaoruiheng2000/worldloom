# 世界数据契约 · `.world.json` · schemaVersion 0

> 状态：规范性（Normative）。引擎校验器是它的实现；修改本文件需要 ADR 并经制作人确认。
> 文件编码：UTF-8 JSON，扩展名 `.world.json`；单文件不超过 1,048,576 字节。

## 1. 约定

| 项 | 约定 |
|---|---|
| 坐标系 | 右手系，**+Y 向上**；相机上方向固定 +Y |
| 单位 | **1.0 = 1 米**；角度在文件中用**度**，引擎内部转弧度 |
| 旋转 | 欧拉角 `rotationDegrees: [rx, ry, rz]`；变换矩阵按列向量约定：`M = T(position) · Ry(ry) · Rx(rx) · Rz(rz) · S(scale)` |
| 颜色 | `[r, g, b]`，各分量 0..1，**sRGB 编码**；着色在引擎内转线性空间 |
| 数值 | 必须是有限数字（拒绝字符串、null、NaN、Infinity、布尔） |
| 未知字段 | **一律报错**（strict），防止拼写错误静默生效 |
| 整数 | `schemaVersion` 必须是整数；其他字段不要求整数 |
| 校验错误收集 | 最多 50 条；尽量一次报告全部错误 |

## 2. 顶层对象

允许的键（除 `fog` 外全部必填）：`schemaVersion`、`meta`、`sky`、`lighting`、`fog`（可选）、`camera`、`entities`。

### 2.1 `schemaVersion`

- 整数，必须等于 `0`。其他值 → `SCHEMA_ERROR`（path: `$.schemaVersion`）。

### 2.2 `meta`

- 对象，允许键：`name`（必填，字符串，1..80 字符）、`author`（可选，字符串 ≤ 80）、`description`（可选，字符串 ≤ 500）。

### 2.3 `sky`

- 对象，允许键：`topColor`（必填，颜色）、`bottomColor`（必填，颜色）。
- 语义：天空渐变从低处的 `bottomColor` 到高处的 `topColor`。

### 2.4 `lighting`

- 对象，允许键：`ambient`、`sun`（均必填）。
- `ambient`：对象，允许键 `color`（必填，颜色）、`intensity`（必填，数字，0 ≤ x ≤ 4）。
- `sun`：对象，允许键 `direction`（必填，vec3，长度 > 1e-6，**光线行进方向**，从太阳指向场景，引擎内归一化）、`color`（必填，颜色）、`intensity`（必填，数字，0 ≤ x ≤ 20）。

### 2.5 `fog`（可选）

- 对象，允许键：`color`（必填，颜色）、`density`（必填，数字，0 ≤ x ≤ 1）。
- 若提供：雾因子 `f = 1 - exp(-(density × distance)^2)`，`distance` 为相机到片元的距离（米）。
- 若未提供：无雾。

### 2.6 `camera`

- 对象，允许键：`position`（必填，vec3）、`target`（必填，vec3）、`fovDegrees`（必填，数字，20 ≤ x ≤ 110）、`near`（必填，数字，0.01 ≤ x ≤ 10）、`far`（必填，数字，10 ≤ x ≤ 5000，且 `far > near`）。
- 语义：透视相机，位于 `position`，看向 `target`，上方向 +Y。
- `position` 与 `target` 距离 ≤ 1e-6 → `SEMANTIC_ERROR`（path: `$.camera`）。
- vec3 分量范围：−10000 ≤ x ≤ 10000。

### 2.7 `entities`

- 数组，长度 1..500。
- 每个元素是对象，允许键：`id`、`name`、`primitive`、`position`、`rotationDegrees`、`scale`、`color`、`material`、`interaction`。

| 字段 | 必填 | 类型/范围 | 默认值 | 说明 |
|---|---|---|---|---|
| `id` | 是 | 字符串，匹配 `^[a-z][a-z0-9_-]{0,63}$`，全文件唯一 | — | 重复 → `SEMANTIC_ERROR` |
| `name` | 否 | 字符串 ≤ 80 | — | 给人看的名字 |
| `primitive` | 是 | `"box"` \| `"plane"` \| `"cylinder"` | — | 见第 3 节 |
| `position` | 否 | vec3，分量 −10000..10000 | `[0, 0, 0]` | 平移（米） |
| `rotationDegrees` | 否 | 3 个有限数字 | `[0, 0, 0]` | 欧拉角，度 |
| `scale` | 否 | vec3，各分量 0 < x ≤ 1000 | `[1, 1, 1]` | 局部缩放 |
| `color` | 是 | 颜色 | — | 基础色（sRGB） |
| `material` | 否 | 对象，允许键见下 | `{ pattern: "none", patternScale: 1 }`（`texture` 缺失不注入） | |
| `interaction` | 否 | 对象，允许键见下 | 无（不注入默认值） | M3 可交互对象（可选字段） |

`material` 对象允许键：
- `pattern`：`"none"` \| `"checker"` \| `"grid"`，默认 `"none"`。
- `patternScale`：数字，0.05 ≤ x ≤ 100，默认 `1`（局部空间单元尺寸，米）。
- `texture`（可选，M4）：字符串，必须匹配 `^assets/(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.(?:png|webp|jpe?g)$` 且总长不超过 200 字符；仅小写字母、数字、`_`、`-`、`/`，不含 `..`、空白或协议。文件位于 `worlds/assets/`，运行时通过 `assets/…` 引用（开发与构建由 Vite publicDir 提供）。缺失时不产生该字段；字段值缺失或加载失败时渲染器回退为 1×1 白色纹理。非法路径报 `SCHEMA_ERROR`，路径 `$.entities[i].material.texture`。

`interaction` 对象（可选；存在时该实体可被玩家在游玩模式中交互）允许键：
- `prompt`：必填，字符串 1..40 字，交互提示语（HUD 显示为 `按 E：<prompt>`）。
- `range`：必填，数字 0.5 ≤ x ≤ 20，玩家身体中心到实体世界 AABB 最近点的有效距离（米）。
- `color`：必填，颜色；玩家按 E 触发时将实体颜色变为该颜色（经 WorldStore 的 `entity.setColor` 命令，可撤销）。
- 三个键都必填，未知键报错；字段缺失则不产生 `interaction` 字段（**不要**为无交互实体注入默认 interaction）。

## 3. 单位几何体

所有几何体以原点为中心、未缩放时尺寸如下：

| primitive | 形状 | 尺寸与法线 |
|---|---|---|
| `box` | 轴对齐立方体 | x/y/z ∈ [−0.5, 0.5]；6 个面，平直法线 |
| `plane` | XZ 平面上的正方形 | x/z ∈ [−0.5, 0.5]，y = 0；法线 +Y（单面） |
| `cylinder` | 轴向 +Y 的圆柱 | 半径 0.5，高 1（y ∈ [−0.5, 0.5]）；侧面平滑法线，顶/底平法线；圆周 32 段 |

## 4. 颜色、光照、图案与纹理

- 颜色转线性：`c_lin = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055)^2.4`。
- 光照（建议实现）：`L = baseColorLin × (ambient.colorLin × ambient.intensity + sun.colorLin × sun.intensity × max(dot(N, normalize(−sun.direction)), 0))`；`L` clamp 到 0..1 后转回 sRGB 输出。
- 图案（`checker` / `grid`）在实体局部空间按 `patternScale` 计算：`checker` 为两阶明暗交替方块；`grid` 为底色 + 暗色格线。具体明暗幅度由渲染器决定，但须可辨。
- 纹理（M4）：存在 `material.texture` 时，按 sRGB 采样并转为线性，RGB 与实体基础色、图案 tint、光照**相乘**（`base = colorLin × textureLin × patternTint`）。纹理坐标复用图案坐标（缩放后的局部米数 ÷ `patternScale`），使用 repeat + linear 采样；`pattern` 照常叠加。当前实现不生成 mipmap（已知限制）。
- 表现层（M4）：方向光使用 3×3 PCF 阴影（只衰减太阳项，环境光不受阴影影响），并叠加固定指数的轻量 Blinn-Phong 高光；这些由渲染器根据现有 `lighting.sun` 自动计算，不引入新的世界字段。

## 5. 错误模型

```ts
type WorldError = {
  code: "PARSE_ERROR" | "SCHEMA_ERROR" | "SEMANTIC_ERROR";
  path: string;    // 根为 "$"，例如 $.entities[2].scale[1]
  message: string; // 给人看的中文说明（可含英文术语）
};
```

- `PARSE_ERROR`：JSON 语法错误、顶层不是对象。`path` 通常为 `$`。
- `SCHEMA_ERROR`：缺字段、类型错、越界、枚举错、未知字段、schemaVersion 不支持、数组长度越界。
- `SEMANTIC_ERROR`：字段类型都对但语义不成立（重复 id、零方向、相机重合、远裁剪 ≤ 近裁剪等）。
- 校验结果：`{ ok: true, world: World } | { ok: false, errors: WorldError[] }`；失败时不得产生半成品 World 供渲染。

## 6. 最小合法示例

```json
{
  "schemaVersion": 0,
  "meta": { "name": "Minimal World", "author": "Worldloom", "description": "A single cube under a sky." },
  "sky": { "topColor": [0.05, 0.08, 0.16], "bottomColor": [0.45, 0.55, 0.7] },
  "lighting": {
    "ambient": { "color": [0.6, 0.7, 1.0], "intensity": 0.25 },
    "sun": { "direction": [-0.5, -0.8, -0.3], "color": [1.0, 0.9, 0.75], "intensity": 2.2 }
  },
  "fog": { "color": [0.3, 0.38, 0.5], "density": 0.008 },
  "camera": { "position": [0, 1.6, 5], "target": [0, 0.2, 0], "fovDegrees": 60, "near": 0.05, "far": 300 },
  "entities": [
    {
      "id": "cube-01",
      "name": "First Cube",
      "primitive": "box",
      "position": [0, 0.5, 0],
      "rotationDegrees": [0, 25, 0],
      "scale": [1, 1, 1],
      "color": [0.8, 0.55, 0.25],
      "material": { "pattern": "checker", "patternScale": 0.5 }
    }
  ]
}
```
