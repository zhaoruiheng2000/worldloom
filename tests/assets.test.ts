import { expect, test } from 'vitest'
import source from '../worlds/tower-floor-01.world.json'
import { createWorldStore } from '../src/edit'
import { buildEditPrompt, buildNewWorldPrompt, describeCommand, parseAiReply } from '../src/ai'
import { validate } from '../src/world/validate'
import { isTexturePath } from '../src/world/texture-path'
import { drawRuns, vertexRanges } from '../src/engine/runs'
import { meshes } from '../src/engine/mesh'
import { resolveAssetUrl } from '../src/assets/url'
import type { Entity, Vec } from '../src/world/types'

const withMaterial = (material: unknown) => validate({
  ...source,
  entities: [{ ...source.entities[0], material }],
})

const validTextures = [
  'assets/stone.png',
  'assets/mosaic.png',
  'assets/materials/stone-2_v1.webp',
  'assets/pic.jpg',
  'assets/pic.jpeg',
]

test('material.texture accepts only safe asset paths and is never injected when absent', () => {
  for (const texture of validTextures) {
    expect(isTexturePath(texture)).toBe(true)
    const result = withMaterial({ pattern: 'none', patternScale: 1, texture })
    if (!result.ok) throw Error(JSON.stringify(result.errors))
    expect(result.world.entities[0].material).toEqual({ pattern: 'none', patternScale: 1, texture })
  }
  const absent = withMaterial({ pattern: 'grid', patternScale: 2 })
  if (!absent.ok) throw Error(JSON.stringify(absent.errors))
  expect(absent.world.entities[0].material).toEqual({ pattern: 'grid', patternScale: 2 })
  expect('texture' in absent.world.entities[0].material).toBe(false)
})

const invalidTextures: [string, unknown][] = [
  ['missing assets prefix', 'stone.png'],
  ['uppercase directory', 'Assets/stone.png'],
  ['uppercase filename', 'assets/Stone.png'],
  ['parent segment', 'assets/../stone.png'],
  ['dot segment', 'assets/./stone.png'],
  ['http URL', 'http://example.com/stone.png'],
  ['data URL', 'data:image/png;base64,AAAA'],
  ['backslash', 'assets\\stone.png'],
  ['query string', 'assets/stone.png?x=1'],
  ['hash', 'assets/stone.png#top'],
  ['space', 'assets/my stone.png'],
  ['unsupported gif', 'assets/stone.gif'],
  ['missing extension', 'assets/stone'],
  ['empty', ''],
  ['too long', 'assets/' + 'a'.repeat(220) + '.png'],
  ['null', null],
  ['number', 42],
  ['object', { file: 'stone.png' }],
]
test.each(invalidTextures)('material.texture rejects %s at the field path', (_name, texture) => {
  expect(isTexturePath(texture)).toBe(false)
  const result = withMaterial({ pattern: 'none', patternScale: 1, texture })
  expect(result.ok).toBe(false)
  if (!result.ok) {
    expect(result.errors[0].path).toBe('$.entities[0].material.texture')
    expect(result.errors[0].code).toBe('SCHEMA_ERROR')
  }
})

test('unknown material keys are still rejected', () => {
  const result = withMaterial({ pattern: 'none', patternScale: 1, texture: 'assets/stone.png', bump: 1 })
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.errors.some(e => e.path === '$.entities[0].material.bump')).toBe(true)
})

test('default world validates and applies generated textures to the showcase entities', () => {
  const result = validate(source)
  if (!result.ok) throw Error(JSON.stringify(result.errors))
  const byId = new Map(result.world.entities.map(e => [e.id, e]))
  expect(byId.get('court')!.material).toEqual({
    pattern: 'checker', patternScale: 2.9, texture: 'assets/mosaic.png',
  })
  const stoneIds = [
    'west-pillar-0-shaft', 'west-pillar-1-shaft', 'west-pillar-2-shaft',
    'east-pillar-0-shaft', 'east-pillar-1-shaft', 'east-pillar-2-shaft',
    'west-beam', 'east-beam', 'west-gate', 'east-gate', 'sanctum',
    'stair-0', 'stair-1', 'stair-2', 'stair-3', 'stair-4', 'stair-5', 'stair-6',
  ]
  for (const id of stoneIds) expect(byId.get(id)!.material.texture).toBe('assets/stone.png')
  expect(result.world.entities.filter(e => e.material.texture).map(e => e.id).sort()).toEqual(
    ['court', ...stoneIds].sort(),
  )
  for (const id of ['platform', 'procession', 'heart', 'altar', 'isle-0'])
    expect(byId.get(id)!.material).not.toHaveProperty('texture')
  expect(byId.get('sanctum')!.material.patternScale).toBe(2.4)
  expect(byId.get('stair-0')!.material.patternScale).toBe(0.9)
})

test('entity.setMaterial sets, clears and atomically rejects invalid texture paths', () => {
  const initial = validate(source)
  if (!initial.ok) throw Error(JSON.stringify(initial.errors))
  const store = createWorldStore(initial.world)
  const courtIndex = store.getSnapshot().entities.findIndex(e => e.id === 'court')
  const before = store.getSnapshot()
  const set = store.dispatch({
    type: 'entity.setMaterial', id: 'court',
    material: { pattern: 'checker', patternScale: 1.45, texture: 'assets/stone.png' },
  })
  expect(set.ok).toBe(true)
  expect(store.getSnapshot().entities[courtIndex].material).toEqual({
    pattern: 'checker', patternScale: 1.45, texture: 'assets/stone.png',
  })
  expect(store.undo()).toBe(true)
  expect(store.getSnapshot()).toBe(before)

  const clear = store.dispatch({
    type: 'entity.setMaterial', id: 'court',
    material: { pattern: 'grid', patternScale: 2 },
  })
  expect(clear.ok).toBe(true)
  expect(store.getSnapshot().entities[courtIndex].material).toEqual({ pattern: 'grid', patternScale: 2 })
  expect(store.getSnapshot().entities[courtIndex].material).not.toHaveProperty('texture')

  store.dispatch({
    type: 'entity.setMaterial', id: 'court',
    material: { pattern: 'checker', patternScale: 1.45, texture: 'assets/mosaic.png' },
  })
  const serialized = store.serialize()
  const revision = store.getRevision()
  const bad = store.dispatch({
    type: 'entity.setMaterial', id: 'court',
    material: { pattern: 'checker', patternScale: 1.45, texture: '../mosaic.png' },
  })
  expect(bad.ok).toBe(false)
  if (!bad.ok) expect(bad.errors[0].path).toBe(`$.entities[${courtIndex}].material.texture`)
  expect(store.serialize()).toBe(serialized)
  expect(store.getRevision()).toBe(revision)

  const added = store.dispatch({
    type: 'entity.add', entity: { primitive: 'box', color: [1, 1, 1], material: { texture: 'assets/mosaic.png' } },
  })
  expect(added.ok).toBe(true)
  expect(store.getSnapshot().entities.at(-1)!.material).toEqual({
    pattern: 'none', patternScale: 1, texture: 'assets/mosaic.png',
  })
})

test('describeCommand reports material textures and survives malformed materials', () => {
  const description = describeCommand({
    type: 'entity.setMaterial', id: 'court',
    material: { pattern: 'checker', patternScale: 1.45, texture: 'assets/mosaic.png' },
  })
  expect(description).toContain('checker')
  expect(description).toContain('1.45')
  expect(description).toContain('assets/mosaic.png')
  expect(describeCommand({
    type: 'entity.setMaterial', id: 'court', material: { pattern: 'grid', patternScale: 2 },
  })).not.toContain('纹理')
  for (const material of [null, [], { pattern: 'checker' },
    { pattern: 'checker', patternScale: 1, texture: 42 },
    { pattern: 'checker', patternScale: 1, texture: '../x.png' },
    { pattern: 'checker', patternScale: 1, extra: true }]) {
    expect(describeCommand({ type: 'entity.setMaterial', id: 'court', material })).toBe('无效命令')
  }
  expect(describeCommand({ type: 'entity.add', entity: {
    primitive: 'box', color: [1, 1, 1], material: { texture: 'assets/stone.png' },
  } })).toContain('添加 box')
  expect(describeCommand({ type: 'entity.add', entity: {
    primitive: 'box', color: [1, 1, 1], material: { texture: '../stone.png' },
  } })).toBe('无效命令')
})

test('edit and new-world prompts advertise only the bundled textures', () => {
  const initial = validate(source)
  if (!initial.ok) throw Error(JSON.stringify(initial.errors))
  for (const text of [
    buildEditPrompt(initial.world, '把地面换成镶嵌纹理'),
    buildNewWorldPrompt('造一座有石柱的塔'),
  ]) {
    expect(text).toContain('texture')
    expect(text).toContain('assets/stone.png')
    expect(text).toContain('assets/mosaic.png')
    expect(text).toContain('只能引用存在资源')
    expect(text).toContain('200')
  }
  expect(buildEditPrompt(initial.world, 'x')).toContain('entity.setMaterial')
})

test('an AI plan that sets a texture previews, applies in one step and undoes', () => {
  const initial = validate(source)
  if (!initial.ok) throw Error(JSON.stringify(initial.errors))
  const store = createWorldStore(initial.world)
  const before = store.getSnapshot()
  const reply = parseAiReply(JSON.stringify({
    kind: 'worldloom.ai-plan', version: 1,
    commands: [{ type: 'entity.setMaterial', id: 'court',
      material: { pattern: 'checker', patternScale: 1.45, texture: 'assets/stone.png' } }],
  }))
  expect(reply.ok).toBe(true)
  if (!reply.ok || reply.reply.kind !== 'plan') throw Error('plan did not parse')
  expect(store.previewBatch(reply.reply.plan.commands).ok).toBe(true)
  expect(store.dispatchBatch(reply.reply.plan.commands).ok).toBe(true)
  expect(store.getSnapshot().entities.find(e => e.id === 'court')!.material.texture).toBe('assets/stone.png')
  expect(store.undo()).toBe(true)
  expect(store.getSnapshot()).toBe(before)
})

const entity = (id: string, primitive: Entity['primitive'], texture?: string,
  pattern: Entity['material']['pattern'] = 'none', color: Vec = [1, 1, 1]): Entity => ({
  id, primitive, position: [0, 0, 0], rotationDegrees: [0, 0, 0], scale: [1, 1, 1], color,
  material: texture ? { pattern, patternScale: 1, texture } : { pattern, patternScale: 1 },
})

test('draw runs merge consecutive entities that share a texture binding', () => {
  expect(drawRuns([])).toEqual([])
  const stone = 'assets/stone.png', mosaic = 'assets/mosaic.png'
  const entities = [
    entity('a', 'box', stone),
    entity('b', 'plane', stone, 'grid', [0.2, 0.4, 0.6]),
    entity('c', 'box', mosaic),
    entity('d', 'cylinder'),
    entity('e', 'plane'),
    entity('f', 'box', stone),
  ]
  expect(drawRuns(entities)).toEqual([
    { firstVertex: 0, count: meshes.box.length + meshes.plane.length, texture: stone },
    { firstVertex: meshes.box.length + meshes.plane.length, count: meshes.box.length, texture: mosaic },
    {
      firstVertex: meshes.box.length * 2 + meshes.plane.length,
      count: meshes.cylinder.length + meshes.plane.length,
    },
    {
      firstVertex: meshes.box.length * 2 + meshes.plane.length + meshes.cylinder.length + meshes.plane.length,
      count: meshes.box.length, texture: stone,
    },
  ])
})

test('draw runs keep alternating textures separate and ranges line up with vertices', () => {
  const stone = 'assets/stone.png', mosaic = 'assets/mosaic.png'
  const alternating = [entity('a', 'box', stone), entity('b', 'box', mosaic), entity('c', 'box', stone)]
  expect(drawRuns(alternating)).toEqual([
    { firstVertex: 0, count: meshes.box.length, texture: stone },
    { firstVertex: meshes.box.length, count: meshes.box.length, texture: mosaic },
    { firstVertex: meshes.box.length * 2, count: meshes.box.length, texture: stone },
  ])
  const plain = [entity('a', 'box'), entity('b', 'plane'), entity('c', 'cylinder')]
  expect(drawRuns(plain)).toEqual([
    { firstVertex: 0, count: meshes.box.length + meshes.plane.length + meshes.cylinder.length },
  ])
  const ranges = vertexRanges(alternating)
  expect(ranges.get('a')).toEqual([0, meshes.box.length])
  expect(ranges.get('b')).toEqual([meshes.box.length, meshes.box.length * 2])
  expect(ranges.get('c')).toEqual([meshes.box.length * 2, meshes.box.length * 3])
  expect(ranges.get('a')![1]).toBe(drawRuns(alternating)[1].firstVertex)
  const combined = [...alternating, entity('x', 'plane'), entity('y', 'cylinder')]
  const total = combined.reduce((sum, e) => sum + meshes[e.primitive].length, 0)
  const runs = drawRuns(combined)
  expect(runs.reduce((sum, run) => sum + run.count, 0)).toBe(total)
  expect(runs.at(-1)!.firstVertex + runs.at(-1)!.count).toBe(total)
  expect(vertexRanges([]).size).toBe(0)
})

test('asset URLs resolve against the document base, including sub-path deployments', () => {
  expect(resolveAssetUrl('assets/stone.png', 'https://example.test/worldloom/'))
    .toBe('https://example.test/worldloom/assets/stone.png')
  expect(resolveAssetUrl('assets/mosaic.png', 'https://example.test/worldloom/index.html?x=1#y'))
    .toBe('https://example.test/worldloom/assets/mosaic.png')
  expect(resolveAssetUrl('assets/stone.png', 'http://localhost:5173/'))
    .toBe('http://localhost:5173/assets/stone.png')
})
