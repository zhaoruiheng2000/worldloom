import { expect, test, vi } from 'vitest'
import source from '../worlds/tower-floor-01.world.json'
import { createWorldStore, type EntityInit, type WorldCommand } from '../src/edit'
import { parseWorld } from '../src/world/load'
import { validate } from '../src/world/validate'

const box: EntityInit = { primitive: 'box', color: [1, 0, 0] }
const id = 'first'
function initial(count = 1) {
  const entities = Array.from({ length: count }, (_, i) => ({ ...box, id: i ? 'item-' + i : id }))
  const result = validate({ ...source, entities })
  if (!result.ok) throw Error(JSON.stringify(result.errors))
  return result.world
}
const rename = (name: string): WorldCommand => ({ type: 'meta.setName', name })

test('append, fill defaults, skip occupied ids and reuse gaps in order', () => {
  const s = createWorldStore(initial())
  const add = (entity: EntityInit) => expect(s.dispatch({ type: 'entity.add', entity }).ok).toBe(true)
  add(box)
  expect(s.getSnapshot().entities[1]).toStrictEqual({ ...box, id: 'entity-001',
    position: [0,0,0], rotationDegrees: [0,0,0], scale: [1,1,1],
    material: { pattern: 'none', patternScale: 1 } })
  add({ ...box, id: 'entity-003', material: { pattern: 'grid' } })
  add(box)
  expect(s.dispatch({ type: 'entity.remove', id: 'entity-001' }).ok).toBe(true)
  add(box)
  expect(s.getSnapshot().entities.map(e => e.id)).toEqual([id,'entity-003','entity-002','entity-001'])
  expect(s.getSnapshot().entities[1].material).toEqual({ pattern: 'grid', patternScale: 1 })
})

test('JSON commands replay identically, preserve partial transforms and clear names', () => {
  const a = createWorldStore(initial()), b = createWorldStore(initial())
  const commands: WorldCommand[] = [
    { type: 'entity.add', entity: box },
    { type: 'entity.setTransform', id, position: [2,3,4], rotationDegrees: [0,90,0] },
    { type: 'entity.setTransform', id, scale: [2,2,2] },
    { type: 'entity.setColor', id, color: [0,1,0] },
    { type: 'entity.setMaterial', id, material: { pattern: 'checker', patternScale: 2 } },
    { type: 'entity.setName', id, name: '柱' },
    rename('新世界'), { type: 'entity.remove', id: 'entity-001' },
  ]
  commands.forEach((cmd, i) => {
    expect(a.dispatch(cmd)).toEqual({ ok: true, revision: i + 1 })
    expect(b.dispatch(JSON.parse(JSON.stringify(cmd))).ok).toBe(true)
    expect(a.serialize()).toBe(b.serialize())
  })
  expect(a.getSnapshot().entities).toEqual([{ ...box, id, name: '柱', position: [2,3,4],
    rotationDegrees: [0,90,0], scale: [2,2,2], color: [0,1,0],
    material: { pattern: 'checker', patternScale: 2 } }])
  expect(a.getSnapshot().meta.name).toBe('新世界')
  a.dispatch({ type: 'entity.setName', id, name: null })
  expect(a.getSnapshot().entities[0]).not.toHaveProperty('name')
})

const failures: [unknown, string][] = [
  [{ type: 'entity.add', entity: { ...box, id } }, '$.entities[1].id'],
  [{ type: 'entity.add', entity: { ...box, id: '!' } }, '$.entities[1].id'],
  [{ type: 'entity.add', entity: { ...box, color: [0,2,0] } }, '$.entities[1].color[1]'],
  [{ type: 'entity.add', entity: { ...box, scale: [0,1,1] } }, '$.entities[1].scale[0]'],
  [{ type: 'entity.remove', id }, '$.entities'],
  [{ type: 'entity.setTransform', id }, '$.entities'],
  [{ type: 'entity.setTransform', id, scale: [1,-1,1] }, '$.entities[0].scale[1]'],
  [{ type: 'entity.setColor', id, color: [NaN,0,0] }, '$.entities[0].color[0]'],
  [{ type: 'entity.setMaterial', id, material: { pattern: 'grid' } }, '$.entities[0].material.patternScale'],
  [{ type: 'entity.setMaterial', id, material: { pattern: 'grid', patternScale: 0 } }, '$.entities[0].material.patternScale'],
  [{ type: 'entity.setName', id, name: 'a'.repeat(81) }, '$.entities[0].name'],
  [rename(''), '$.meta.name'], [{ type: 'unknown' }, '$'], ['{', '$'],
  [' '.repeat(1048577), '$'], ['{}', '$.schemaVersion'],
]
test.each(failures)('atomic rejection %#', (cmd, path) => {
  const s = createWorldStore(initial())
  s.dispatch(rename('A'))
  s.dispatch(rename('B'))
  s.undo()
  const before = s.getSnapshot(), listener = vi.fn()
  s.subscribe(listener)
  const result = typeof cmd === 'string' ? s.load(cmd) : s.dispatch(cmd as WorldCommand)
  expect(result).toMatchObject({ ok: false, revision: 3 })
  if (!result.ok) expect(result.errors[0].path).toBe(path)
  expect(s.getSnapshot()).toBe(before)
  expect(s.getRevision()).toBe(3)
  expect(s.isDirty()).toBe(true)
  expect(listener).not.toHaveBeenCalled()
  expect(s.redo()).toBe(true)
  expect(s.getSnapshot().meta.name).toBe('B')
  s.undo()
  expect(s.undo()).toBe(true)
  expect(s.isDirty()).toBe(false)
})

test('entity cap fails without a commit', () => {
  const s = createWorldStore(initial(500)), before = s.getSnapshot(), listener = vi.fn()
  s.subscribe(listener)
  expect(s.dispatch({ type: 'entity.add', entity: box })).toMatchObject({
    ok: false, revision: 0, errors: [{ path: '$.entities' }] })
  expect(s.getSnapshot()).toBe(before)
  expect(s.canUndo() || s.canRedo()).toBe(false)
  expect(listener).not.toHaveBeenCalled()
})

test.each(['remove','setTransform','setColor','setMaterial','setName'])('missing id for %s', action => {
  const s = createWorldStore(initial())
  expect(s.dispatch({ type: 'entity.' + action, id: 'gone' } as WorldCommand)).toMatchObject({
    ok: false, errors: [{ code: 'SEMANTIC_ERROR', path: '$.entities', message: '找不到实体 "gone"' }] })
})

test('bounded history, revision, synchronous events and branching', () => {
  const s = createWorldStore(initial()), listener = vi.fn()
  s.subscribe(listener)
  expect(s.getRevision()).toBe(0)
  for (let i = 0; i < 101; i++) s.dispatch(rename(String(i)))
  for (let i = 0; i < 100; i++) expect(s.undo()).toBe(true)
  expect(s.undo()).toBe(false)
  expect(s.getSnapshot().meta.name).toBe('0')
  for (let i = 0; i < 100; i++) expect(s.redo()).toBe(true)
  expect(s.redo()).toBe(false)
  expect(s.getRevision()).toBe(301)
  expect(listener.mock.calls.map(c => c[1])).toEqual(Array.from({ length: 301 }, (_, i) => i + 1))
  expect(listener.mock.lastCall?.[0]).toBe(s.getSnapshot())
  s.undo()
  s.dispatch(rename('branch'))
  expect(s.canRedo()).toBe(false)
})

test('save baseline compares text, load resets both stacks before notification', () => {
  const s = createWorldStore(initial()), listener = vi.fn()
  const off = s.subscribe(listener)
  expect(s.isDirty()).toBe(false)
  s.dispatch(rename('A'))
  expect(s.isDirty()).toBe(true)
  const text = s.serialize()
  expect(text).toBe(JSON.stringify(s.getSnapshot(), null, 2) + '\n')
  expect(parseWorld(text)).toStrictEqual({ ok: true, world: s.getSnapshot() })
  s.markSaved()
  expect(s.isDirty()).toBe(false)
  expect(listener).toHaveBeenCalledTimes(1)
  expect(s.getRevision()).toBe(1)
  s.dispatch(rename('B'))
  s.undo()
  expect(s.isDirty()).toBe(false)
  expect(s.canUndo() && s.canRedo()).toBe(true)
  expect(s.load(JSON.stringify(source))).toEqual({ ok: true, revision: 4 })
  expect(s.isDirty() || s.canUndo() || s.canRedo()).toBe(false)
  expect(s.getSnapshot().entities).toHaveLength(source.entities.length)
  expect(listener).toHaveBeenCalledTimes(4)
  expect(listener.mock.lastCall?.[0]).toBe(s.getSnapshot())
  off()
  s.dispatch(rename('C'))
  expect(listener).toHaveBeenCalledTimes(4)
})

test('deep freeze and isolate caller data', () => {
  const world = initial(), s = createWorldStore(world), snapshot = s.getSnapshot()
  world.entities[0].color[0] = 0
  expect(snapshot.entities[0].color[0]).toBe(1)
  expect(snapshot).toBe(s.getSnapshot())
  expect(() => Object.assign(snapshot, { schemaVersion: 1 })).toThrow()
  expect(() => snapshot.entities.pop()).toThrow()
  expect(() => { snapshot.entities[0].material.patternScale = 3 }).toThrow()
  expect(() => { snapshot.camera.position[0] = 2 }).toThrow()
  s.dispatch({ type: 'entity.add', entity: box })
  expect(Object.isFrozen(box.color)).toBe(false)
  expect(Object.isFrozen(s.getSnapshot().entities[1].color)).toBe(true)
})
