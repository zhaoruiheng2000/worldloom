import type { Entity, Interaction, Vec, World } from '../world/types'

export type WorldDiff = {
  equal: boolean
  settings: string[]
  added: string[]
  removed: string[]
  changed: string[]
  orderChanged: boolean
}

const vec = (v: Vec) => `[${v.join(', ')}]`
const quote = (v: string | undefined) => v === undefined ? '（无）' : `「${v}」`
const interactionText = (it: Interaction | undefined) =>
  !it ? '无' : `交互「${it.prompt}」（范围 ${it.range}，颜色 ${vec(it.color)}）`
const vecChanged = (a: Vec, b: Vec) => a.some((value, i) => value !== b[i])

function settingLines(before: Readonly<World>, after: Readonly<World>): string[] {
  const out: string[] = []
  if (before.meta.name !== after.meta.name)
    out.push(`世界名：${quote(before.meta.name)} → ${quote(after.meta.name)}`)
  if (before.meta.author !== after.meta.author)
    out.push(`作者：${quote(before.meta.author)} → ${quote(after.meta.author)}`)
  if (before.meta.description !== after.meta.description)
    out.push(`描述：${quote(before.meta.description)} → ${quote(after.meta.description)}`)
  if (vecChanged(before.sky.topColor, after.sky.topColor))
    out.push(`天空顶色：${vec(before.sky.topColor)} → ${vec(after.sky.topColor)}`)
  if (vecChanged(before.sky.bottomColor, after.sky.bottomColor))
    out.push(`天空底色：${vec(before.sky.bottomColor)} → ${vec(after.sky.bottomColor)}`)
  const ba = before.lighting.ambient, aa = after.lighting.ambient
  if (vecChanged(ba.color, aa.color))
    out.push(`环境光颜色：${vec(ba.color)} → ${vec(aa.color)}`)
  if (ba.intensity !== aa.intensity)
    out.push(`环境光强度：${ba.intensity} → ${aa.intensity}`)
  const bs = before.lighting.sun, as = after.lighting.sun
  if (vecChanged(bs.color, as.color))
    out.push(`太阳光颜色：${vec(bs.color)} → ${vec(as.color)}`)
  if (bs.intensity !== as.intensity)
    out.push(`太阳光强度：${bs.intensity} → ${as.intensity}`)
  if (vecChanged(bs.direction, as.direction))
    out.push(`太阳方向：${vec(bs.direction)} → ${vec(as.direction)}`)
  if (!before.fog && after.fog)
    out.push(`雾：无 → 有（颜色 ${vec(after.fog.color)}，密度 ${after.fog.density}）`)
  else if (before.fog && !after.fog)
    out.push(`雾：有（颜色 ${vec(before.fog.color)}，密度 ${before.fog.density}） → 无`)
  else if (before.fog && after.fog) {
    if (vecChanged(before.fog.color, after.fog.color))
      out.push(`雾颜色：${vec(before.fog.color)} → ${vec(after.fog.color)}`)
    if (before.fog.density !== after.fog.density)
      out.push(`雾密度：${before.fog.density} → ${after.fog.density}`)
  }
  const bc = before.camera, ac = after.camera
  if (vecChanged(bc.position, ac.position))
    out.push(`相机位置：${vec(bc.position)} → ${vec(ac.position)}`)
  if (vecChanged(bc.target, ac.target))
    out.push(`相机目标：${vec(bc.target)} → ${vec(ac.target)}`)
  if (bc.fovDegrees !== ac.fovDegrees)
    out.push(`视场角：${bc.fovDegrees} → ${ac.fovDegrees}`)
  if (bc.near !== ac.near)
    out.push(`近裁剪面：${bc.near} → ${ac.near}`)
  if (bc.far !== ac.far)
    out.push(`远裁剪面：${bc.far} → ${ac.far}`)
  return out
}

function entityChanges(before: Entity, after: Entity): string[] {
  const parts: string[] = []
  if (before.name !== after.name)
    parts.push(`名称 ${quote(before.name)} → ${quote(after.name)}`)
  if (before.primitive !== after.primitive)
    parts.push(`图元 ${before.primitive} → ${after.primitive}`)
  if (vecChanged(before.position, after.position))
    parts.push(`位置 ${vec(before.position)} → ${vec(after.position)}`)
  if (vecChanged(before.rotationDegrees, after.rotationDegrees))
    parts.push(`旋转 ${vec(before.rotationDegrees)} → ${vec(after.rotationDegrees)}`)
  if (vecChanged(before.scale, after.scale))
    parts.push(`缩放 ${vec(before.scale)} → ${vec(after.scale)}`)
  if (vecChanged(before.color, after.color))
    parts.push(`颜色 ${vec(before.color)} → ${vec(after.color)}`)
  if (before.material.pattern !== after.material.pattern)
    parts.push(`图案 ${before.material.pattern} → ${after.material.pattern}`)
  if (before.material.patternScale !== after.material.patternScale)
    parts.push(`图案尺寸 ${before.material.patternScale} → ${after.material.patternScale}`)
  if (before.material.texture !== after.material.texture)
    parts.push(`纹理 ${before.material.texture ?? '无'} → ${after.material.texture ?? '无'}`)
  const bi = before.interaction, ai = after.interaction
  if (!bi && ai) parts.push(`交互 无 → ${interactionText(ai)}`)
  else if (bi && !ai) parts.push(`交互 ${interactionText(bi)} → 无`)
  else if (bi && ai) {
    if (bi.prompt !== ai.prompt)
      parts.push(`交互提示 ${quote(bi.prompt)} → ${quote(ai.prompt)}`)
    if (bi.range !== ai.range)
      parts.push(`交互范围 ${bi.range} → ${ai.range}`)
    if (vecChanged(bi.color, ai.color))
      parts.push(`交互颜色 ${vec(bi.color)} → ${vec(ai.color)}`)
  }
  return parts
}

export function diffWorlds(before: Readonly<World>, after: Readonly<World>): WorldDiff {
  const settings = settingLines(before, after)
  const beforeById = new Map(before.entities.map(entity => [entity.id, entity]))
  const afterById = new Map(after.entities.map(entity => [entity.id, entity]))
  const added: string[] = []
  const removed: string[] = []
  const changed: string[] = []
  for (const entity of after.entities) {
    const previous = beforeById.get(entity.id)
    if (!previous) added.push(`新增 ${entity.id}（${entity.primitive}）`)
    else {
      const parts = entityChanges(previous, entity)
      if (parts.length) changed.push(`修改 ${entity.id}：${parts.join('；')}`)
    }
  }
  for (const entity of before.entities) {
    if (!afterById.has(entity.id)) removed.push(`删除 ${entity.id}（${entity.primitive}）`)
  }
  const commonBefore = before.entities.filter(entity => afterById.has(entity.id)).map(entity => entity.id)
  const commonAfter = after.entities.filter(entity => beforeById.has(entity.id)).map(entity => entity.id)
  const orderChanged = commonBefore.some((id, i) => id !== commonAfter[i])
  return {
    equal: !settings.length && !added.length && !removed.length && !changed.length && !orderChanged,
    settings, added, removed, changed, orderChanged,
  }
}

export function formatWorldDiff(diff: WorldDiff): string {
  const total = diff.settings.length + diff.added.length + diff.removed.length + diff.changed.length +
    (diff.orderChanged ? 1 : 0)
  if (!total) return '两个版本一致。'
  const head = `差异：设置 ${diff.settings.length} 项 · 新增 ${diff.added.length} · 删除 ${diff.removed.length} · ` +
    `修改 ${diff.changed.length}${diff.orderChanged ? ' · 顺序变化' : ''}（共 ${total} 项）`
  const out = [head]
  if (diff.settings.length) out.push('', '世界与环境：', ...diff.settings.map(line => '  • ' + line))
  const entities = [
    ...diff.added.map(line => '  + ' + line),
    ...diff.removed.map(line => '  - ' + line),
    ...diff.changed.map(line => '  ~ ' + line),
    ...(diff.orderChanged ? ['  ↕ 实体顺序发生变化'] : []),
  ]
  if (entities.length) out.push('', '实体：', ...entities)
  return out.join('\n')
}
