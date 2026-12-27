import type { Result, World, WorldError, Vec } from './types'
import { isTexturePath } from './texture-path'

type Fields = Record<string, unknown>
const object = (v: unknown): v is Fields => !!v && typeof v === 'object' && !Array.isArray(v)
export function failure(message: string, code: WorldError['code'] = 'PARSE_ERROR'): Result {
  return { ok: false, errors: [{code, path: '$', message}] }
}

export function validate(value: unknown): Result {
  if (!object(value)) return failure('顶层必须是对象')
  const errors: WorldError[] = []
  function error(path: string, message: string, code: WorldError['code'] = 'SCHEMA_ERROR') {
    if (errors.length < 50) errors.push({code, path, message})
  }

  type Rule = (v: unknown, path: string) => unknown
  const record = (rules: Record<string, Rule>): Rule => (v, path) => {
    if (!object(v)) return error(path, '必须提供对象')
    const out: Fields = {}
    for (const [key, rule] of Object.entries(rules)) {
      const field = rule(v[key], path + '.' + key)
      if (field !== undefined) out[key] = field
    }
    for (const key of Object.keys(v).sort()) {
      if (!Object.hasOwn(rules, key)) error(path + '.' + key, '未知字段')
      if (errors.length === 50) break
    }
    return out
  }
  const optional = (rule: Rule, fallback?: unknown): Rule =>
    (v,p) => v === undefined ? structuredClone(fallback) : rule(v,p)
  const string = (max = 80, min = 0): Rule => (v,p) =>
    typeof v === 'string' && [...v].length >= min && [...v].length <= max
      ? v : error(p, '必须是长度为 ' + min + ' 至 ' + max + ' 的字符串')
  const choice = (...options: string[]): Rule => (v,p) =>
    typeof v === 'string' && options.includes(v) ? v : error(p,'只能是 ' + options.join('、'))
  const number = (min = -Infinity, max = Infinity, positive = false): Rule => (v,p) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return error(p,'必须是有限数字')
    if (v < min || v > max || (positive && v === 0))
      return error(p, positive ? '必须大于 0 且不超过 1000' : '范围为 ' + min + ' 至 ' + max)
    return v
  }
  const vector = (rule = number()): Rule => (v,p) => {
    if (!Array.isArray(v) || v.length !== 3) return error(p,'必须是含 3 个数字的数组')
    const parts = Array.from(v,(x,i) => rule(x,p+'['+i+']'))
    if (!parts.includes(undefined)) return parts
  }
  const color = vector(number(0,1))
  const position = vector(number(-10000,10000))
  const ids = new Set<string>()
  const entity = record({
    id(v,p) {
      if (typeof v !== 'string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(v))
        return error(p,'需小写字母开头，仅限小写字母、数字、下划线和短横线，最长 64 位')
      if (ids.has(v)) error(p,'实体 id 重复','SEMANTIC_ERROR')
      ids.add(v)
      return v
    },
    name: optional(string()), primitive: choice('box','plane','cylinder'),
    position: optional(position,[0,0,0]), rotationDegrees: optional(vector(),[0,0,0]),
    scale: optional(vector(number(0,1000,true)),[1,1,1]), color,
    material: (v = {},p) => record({
      pattern: optional(choice('checker','grid','none'),'none'),
      patternScale: optional(number(.05,100),1),
      texture: optional((v,p) => isTexturePath(v)
        ? v
        : error(p,'必须是 assets/ 下的安全纹理路径（小写字母、数字、_、-、/；支持 png、webp、jpg、jpeg；最多 200 字符）')),
    })(v,p),
    interaction: optional(record({
      prompt: string(40,1), range: number(.5,20), color,
    })),
  })
  const root = record({
    schemaVersion: (v,p) => v === 0 ? v : error(p,'仅支持整数版本 0'),
    meta: record({name: string(80,1), author: optional(string()), description: optional(string(500))}),
    sky: record({topColor: color, bottomColor: color}),
    lighting: record({
      ambient: record({color, intensity: number(0,4)}),
      sun: record({color, intensity: number(0,20), direction(v,p) {
        const d = vector()(v,p) as Vec | undefined
        if (d && Math.hypot(...d) <= 1e-6) error(p,'方向长度必须大于 0.000001','SEMANTIC_ERROR')
        return d
      }}),
    }),
    fog: optional(record({color, density: number(0,1)})),
    camera(v,p) {
      const c = record({position,target: position, near: number(.01,10), far: number(10,5000),
        fovDegrees: number(20,110)})(v,p) as World['camera'] | undefined
      if (c && c.far <= c.near) error(p+'.far','远裁剪距离必须大于近裁剪距离','SEMANTIC_ERROR')
      if (c?.position && c.target && Math.hypot(...c.position.map((x,i)=>x-c.target[i])) <= 1e-6)
        error(p,'相机位置和目标点距离必须大于 0.000001','SEMANTIC_ERROR')
      return c
    },
    entities(v,p) {
      if (!Array.isArray(v)) return error(p,'必须提供实体数组')
      if (!v.length || v.length > 500) error(p,'实体数量应为 1 至 500')
      return Array.from(v.slice(0,500),(item,i)=>entity(item,p+'['+i+']'))
    },
  })
  const world = root(value,'$') as World
  return errors.length ? {ok:false, errors} : {ok:true, world}
}
