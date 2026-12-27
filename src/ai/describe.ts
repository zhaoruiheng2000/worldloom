import { isTexturePath } from '../world/texture-path'

const invalid = '无效命令'
function vector(v: unknown, min = -Infinity, max = Infinity) {
  return Array.isArray(v) && v.length === 3 &&
    Array.from(v).every(n => Number.isFinite(n) && n >= min && n <= max)
}
function validId(id: unknown) {
  return typeof id === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(id)
}

function validMaterial(value: unknown, partial: boolean) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { pattern, patternScale, texture } = value as Record<string, unknown>
  return Object.keys(value).every(k => k === 'pattern' || k === 'patternScale' || k === 'texture') &&
    ((partial && pattern === undefined) || pattern === 'grid' || pattern === 'none' || pattern === 'checker') &&
    ((partial && patternScale === undefined) ||
      (typeof patternScale === 'number' && patternScale >= 0.05 && patternScale <= 100)) &&
    (texture === undefined || isTexturePath(texture))
}

function transform(c: Record<string, unknown>) {
  const parts = []
  for (const key of ['position','rotationDegrees','scale']) {
    const v = c[key]
    if (v === undefined) continue
    const valid = key === 'scale' ? vector(v, Number.MIN_VALUE, 1000) :
      key === 'position' ? vector(v, -10000, 10000) : vector(v)
    if (!valid) return null
    parts.push(key + '=[' + v + ']')
  }
  return parts.join('，')
}

export function describeCommand(command: unknown): string {
  try {
    if (!command || typeof command !== 'object' || Array.isArray(command)) return invalid
    const c = command as Record<string, unknown>
    const { type, id, name } = c
    if (typeof type !== 'string') return invalid
    if (type === 'meta.setName')
      return typeof name === 'string' && name && [...name].length <= 80 ? '世界改名为「' + name + '」' : invalid
    if (type === 'entity.add') {
      const e = c.entity as Record<string, unknown>
      if (!e || Array.isArray(e) || !['box','plane','cylinder'].includes(e.primitive as string) ||
          (e.name !== undefined && (typeof e.name !== 'string' || [...e.name].length > 80)) ||
          (e.material !== undefined && !validMaterial(e.material, true)) || transform(e) === null ||
          !vector(e.color, 0, 1) || (e.id !== undefined && !validId(e.id))) return invalid
      return `添加 ${e.primitive}（id: ${e.id ?? '自动生成'}，颜色 [${e.color}]）`
    }
    if (!validId(id)) return invalid
    const prefix = '修改实体 ' + id + ' 的'
    switch (type) {
      case 'entity.remove': return '删除实体 ' + id
      case 'entity.setName':
        if (name === null) return '清除实体 ' + id + ' 的名称'
        return typeof name === 'string' && [...name].length <= 80 ? prefix + '名称为「' + name + '」' : invalid
      case 'entity.setColor':
        return vector(c.color, 0, 1) ? prefix + '颜色为 [' + c.color + ']' : invalid
      case 'entity.setMaterial': {
        if (!validMaterial(c.material, false)) return invalid
        const { pattern, patternScale, texture } = c.material as Record<string, unknown>
        const tex = typeof texture === 'string' ? `，纹理 ${texture}` : ''
        return prefix + `材质为 ${pattern}（单元尺寸 ${patternScale}${tex}）`
      }
      case 'entity.setInteraction': {
        if (c.interaction === null) return '清除实体 ' + id + ' 的交互'
        const it = c.interaction as Record<string, unknown> | undefined
        if (!it || typeof it !== 'object' || Array.isArray(it)) return invalid
        if (Object.keys(it).some(k => !['prompt','range','color'].includes(k))) return invalid
        if (typeof it.prompt !== 'string' || !it.prompt || [...it.prompt].length > 40) return invalid
        if (typeof it.range !== 'number' || !Number.isFinite(it.range) || it.range < 0.5 || it.range > 20) return invalid
        if (!vector(it.color, 0, 1)) return invalid
        return prefix + `交互「${it.prompt}」（范围 ${it.range}，激活颜色 [${it.color}]）`
      }
      case 'entity.setTransform': {
        const fields = transform(c)
        return fields ? prefix + '变换 ' + fields : invalid
      }
      default: return '未知命令'
    }
  } catch {
    return invalid
  }
}
