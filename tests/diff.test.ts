import { expect, test } from 'vitest'
import source from '../worlds/tower-floor-01.world.json'
import { validate } from '../src/world/validate'
import type { Entity, World } from '../src/world/types'
import { diffWorlds, formatWorldDiff } from '../src/diff/world-diff'

function parsed(value: unknown): World {
  const result = validate(value)
  if (!result.ok) throw Error(JSON.stringify(result.errors))
  return result.world
}
const small = parsed({
  ...source,
  entities: source.entities.filter(entity => ['court', 'heart'].includes(entity.id)),
})
const clone = (world: World = small): World => structuredClone(world)

test('identical worlds compare equal in a human-readable sentence', () => {
  const diff = diffWorlds(small, clone())
  expect(diff).toEqual({ equal: true, settings: [], added: [], removed: [], changed: [], orderChanged: false })
  expect(formatWorldDiff(diff)).toBe('两个版本一致。')
})

test('world settings, lighting, fog and camera changes are listed field by field', () => {
  const after = clone()
  after.meta = { name: '新世界', author: '作者乙', description: '新的描述' }
  after.sky = { topColor: [0, 0, 1], bottomColor: [1, 0, 0] }
  after.lighting.ambient = { color: [1, 0, 0], intensity: 1.2 }
  after.lighting.sun = { color: [1, 1, 1], intensity: 3, direction: [0, -1, 0] }
  delete after.fog
  after.camera = { ...after.camera, position: [1, 2, 3], target: [4, 5, 6], fovDegrees: 70, near: 0.2, far: 600 }
  const diff = diffWorlds(small, after)
  expect(diff.equal).toBe(false)
  expect(diff.added).toEqual([]); expect(diff.removed).toEqual([]); expect(diff.changed).toEqual([])
  const text = diff.settings.join('\n')
  for (const piece of [
    '世界名：「浮空塔一层 · 晨曦之门」 → 「新世界」',
    '作者：「Worldloom」 → 「作者乙」', '描述：（无） → 「新的描述」',
    '天空顶色：[0.14, 0.38, 0.65] → [0, 0, 1]', '天空底色：[0.95, 0.86, 0.76] → [1, 0, 0]',
    '环境光颜色：[0.62, 0.76, 1] → [1, 0, 0]', '环境光强度：0.67 → 1.2',
    '太阳光颜色：[1, 0.8, 0.56] → [1, 1, 1]', '太阳光强度：2.55 → 3',
    '太阳方向：[-0.86, -0.42, -0.34] → [0, -1, 0]',
    '雾：有（颜色 [0.76, 0.82, 0.9]，密度 0.021） → 无',
    '相机位置：[2.7, 4.1, 12] → [1, 2, 3]', '相机目标：[0, 3.8, -5] → [4, 5, 6]',
    '视场角：57 → 70', '近裁剪面：0.05 → 0.2', '远裁剪面：300 → 600',
  ]) expect(text).toContain(piece)
  const formatted = formatWorldDiff(diff)
  expect(formatted).toContain('世界与环境：')
  expect(formatted).toContain('  • 世界名：')
  expect(formatted).not.toContain('实体：')
  expect(formatWorldDiff(diff)).toBe(formatted)
})

test('fog creation and color/density edits are distinguished', () => {
  const noFog = clone(); delete noFog.fog
  expect(diffWorlds(noFog, clone()).settings.join('\n')).toContain('雾：无 → 有（颜色 [0.76, 0.82, 0.9]，密度 0.021）')
  const changed = clone(); changed.fog = { color: [1, 1, 1], density: 0.5 }
  const diff = diffWorlds(small, changed)
  expect(diff.settings).toEqual([
    '雾颜色：[0.76, 0.82, 0.9] → [1, 1, 1]',
    '雾密度：0.021 → 0.5',
  ])
})

test('entity field changes are human-readable and report absent texture/interaction', () => {
  const after = clone()
  const court = after.entities.find(entity => entity.id === 'court')!
  court.name = '主庭院'
  court.position = [1, 0, 0]
  court.rotationDegrees = [0, 10, 0]
  court.scale = [20, 1, 23]
  court.color = [1, 1, 1]
  court.material = { pattern: 'grid', patternScale: 3.3 }
  const heart = after.entities.find(entity => entity.id === 'heart')!
  heart.interaction = { prompt: '点亮晨星', range: 6, color: [1, 1, 1] }
  const diff = diffWorlds(small, after)
  expect(diff.equal).toBe(false)
  expect(diff.changed).toHaveLength(2)
  const courtLine = diff.changed.find(line => line.startsWith('修改 court：'))!
  for (const piece of ['名称 （无） → 「主庭院」', '位置 [0, 0, 0] → [1, 0, 0]',
    '旋转 [0, 0, 0] → [0, 10, 0]', '缩放 [18, 1, 23] → [20, 1, 23]',
    '颜色 [0.83, 0.78, 0.69] → [1, 1, 1]', '图案 checker → grid',
    '图案尺寸 2.9 → 3.3', '纹理 assets/mosaic.png → 无']) expect(courtLine).toContain(piece)
  const heartLine = diff.changed.find(line => line.startsWith('修改 heart：'))!
  expect(heartLine).toContain('交互提示 「点亮金心」 → 「点亮晨星」')
  expect(heartLine).toContain('交互范围 5 → 6')
  expect(heartLine).toContain('交互颜色 [1, 0.72, 0.18] → [1, 1, 1]')
  const restored = clone(after)
  const restoredHeart = restored.entities.find(entity => entity.id === 'heart')!
  delete restoredHeart.interaction
  expect(diffWorlds(after, restored).changed[0]).toContain('交互 交互「点亮晨星」（范围 6，颜色 [1, 1, 1]） → 无')
})

test('added and removed entities are listed in world order without order noise', () => {
  const after = clone()
  const extra: Entity = { ...after.entities[0], id: 'new-altar', name: '新祭坛', primitive: 'cylinder' }
  after.entities.push(extra)
  after.entities = after.entities.filter(entity => entity.id !== 'heart')
  const diff = diffWorlds(small, after)
  expect(diff.added).toEqual(['新增 new-altar（cylinder）'])
  expect(diff.removed).toEqual(['删除 heart（box）'])
  expect(diff.changed).toEqual([])
  expect(diff.orderChanged).toBe(false)
  expect(formatWorldDiff(diff)).toContain('  + 新增 new-altar（cylinder）')
  expect(formatWorldDiff(diff)).toContain('  - 删除 heart（box）')
})

test('reordering the same entities is reported, and deterministic', () => {
  const after = clone(); after.entities.reverse()
  const first = diffWorlds(small, after)
  expect(first.added).toEqual([]); expect(first.removed).toEqual([]); expect(first.changed).toEqual([])
  expect(first.orderChanged).toBe(true); expect(first.equal).toBe(false)
  expect(formatWorldDiff(first)).toContain('顺序变化')
  expect(formatWorldDiff(first)).toContain('  ↕ 实体顺序发生变化')
  expect(diffWorlds(small, after)).toEqual(first)
})

test('diffing does not mutate either world', () => {
  const before = clone(), after = clone()
  after.entities[0].color = [1, 1, 1]
  const beforeText = JSON.stringify(before), afterText = JSON.stringify(after)
  diffWorlds(before, after)
  expect(JSON.stringify(before)).toBe(beforeText)
  expect(JSON.stringify(after)).toBe(afterText)
})
