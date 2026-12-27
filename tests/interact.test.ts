import { expect, test } from 'vitest'
import { describeCommand, buildEditPrompt, buildNewWorldPrompt, parseAiReply } from '../src/ai'
import { createWorldStore, type WorldCommand } from '../src/edit'
import { distanceToAABB, nearestInteraction } from '../src/play/interact'
import { validate } from '../src/world/validate'
import type { Entity } from '../src/world/types'
import source from '../worlds/tower-floor-01.world.json'

const box = (id: string, position: [number,number,number], interaction?: Entity['interaction']): Entity => ({
  id, primitive: 'box', position, rotationDegrees: [0,0,0], scale: [1,1,1],
  color: [1,1,1], material: { pattern: 'none', patternScale: 1 }, ...(interaction ? { interaction } : {})
})

test('AABB distance and nearest interaction with range and stable ties', () => {
  const a = box('a', [0,0,0], { prompt: 'A', range: 3, color: [1,0,0] })
  const b = box('b', [2,0,0], { prompt: 'B', range: 3, color: [0,1,0] })
  const plain = box('plain', [0.5,0,0])
  expect(distanceToAABB([0,0,0], { min: [-1,-1,-1], max: [1,1,1] })).toBe(0)
  expect(distanceToAABB([4,0,0], { min: [-1,-1,-1], max: [1,1,1] })).toBe(3)
  expect(nearestInteraction([a, b, plain], [2.9,0,0])?.entity.id).toBe('b')
  expect(nearestInteraction([a, b, plain], [10,0,0])).toBeUndefined()
  const tieA = box('first', [0,0,0], { prompt: '1', range: 5, color: [1,0,0] })
  const tieB = box('second', [0,0,0], { prompt: '2', range: 5, color: [0,1,0] })
  expect(nearestInteraction([tieA, tieB], [0,0,0])?.entity.id).toBe('first')
})

test('default world heart can be reached from the tower top and interaction is validated', () => {
  const world = validate(source)
  if (!world.ok) throw Error(JSON.stringify(world.errors))
  const heart = world.world.entities.find(e => e.id === 'heart')!
  expect(heart.interaction).toEqual({ prompt: '点亮金心', range: 5, color: [1,0.72,0.18] })
  // standing on the sanctum (top ≈ 1.54) under the floating heart
  expect(nearestInteraction(world.world.entities, [0, 1.54 + 0.825, -6])?.entity.id).toBe('heart')
  expect(nearestInteraction(world.world.entities, [0, 2.4, 20])).toBeUndefined()
})

test('interaction schema is strict and optional', () => {
  const base = validate(source)
  if (!base.ok) throw Error('source invalid')
  const w = base.world
  const setEntity = (entity: unknown) => validate({ ...w, entities: [entity] })
  const ok = setEntity({ id: 'a', primitive: 'box', color: [1,1,1],
    interaction: { prompt: '交互', range: 1, color: [1,0,0] } })
  expect(ok.ok).toBe(true)
  const bad: [unknown, string][] = [
    [{ interaction: { prompt: '', range: 1, color: [1,0,0] } }, 'interaction.prompt'],
    [{ interaction: { prompt: 'x'.repeat(41), range: 1, color: [1,0,0] } }, 'interaction.prompt'],
    [{ interaction: { prompt: 'x', range: 0.49, color: [1,0,0] } }, 'interaction.range'],
    [{ interaction: { prompt: 'x', range: 20.1, color: [1,0,0] } }, 'interaction.range'],
    [{ interaction: { prompt: 'x', range: 1, color: [2,0,0] } }, 'interaction.color[0]'],
    [{ interaction: { prompt: 'x', range: 1, color: [1,0,0], extra: 1 } }, 'interaction.extra'],
    [{ interaction: { prompt: 'x', range: 1 } }, 'interaction.color'],
    [{ interaction: null }, 'interaction'],
  ]
  for (const [extra, key] of bad) {
    const r = setEntity({ id: 'a', primitive: 'box', color: [1,1,1], ...(extra as object) })
    expect(r).toMatchObject({ ok: false, errors: [{ path: '$.entities[0].' + key }] })
  }
})

test('entity.setInteraction sets, clear, atomically rejects invalid, and works in batches and undo', () => {
  const base = validate(source)
  if (!base.ok) throw Error('source invalid')
  const s = createWorldStore(base.world)
  const interaction = { prompt: '点亮金心', range: 5, color: [1,0.72,0.18] as [number,number,number] }
  expect(s.dispatch({ type: 'entity.setColor', id: 'heart', color: interaction.color }).ok).toBe(true)
  expect(s.getSnapshot().entities.find(e => e.id === 'heart')!.interaction).toEqual(interaction)
  expect(s.dispatch({ type: 'entity.setName', id: 'heart', name: 'K' }).ok).toBe(true)
  expect(s.dispatch({ type: 'entity.setInteraction', id: 'heart', interaction: null }).ok).toBe(true)
  expect(s.getSnapshot().entities.find(e => e.id === 'heart')).not.toHaveProperty('interaction')
  expect(s.dispatch({ type: 'entity.setInteraction', id: 'heart', interaction })).toEqual({ ok: true, revision: 4 })
  const before = s.getSnapshot()
  const bad = s.dispatch({ type: 'entity.setInteraction', id: 'heart', interaction: { ...interaction, range: 99 } })
  expect(bad).toMatchObject({ ok: false, errors: [{ path: '$.entities[101].interaction.range' }] })
  expect(s.getSnapshot()).toBe(before)
  expect(s.dispatch({ type: 'entity.setInteraction', id: 'ghost', interaction }))
    .toMatchObject({ ok: false, errors: [{ code: 'SEMANTIC_ERROR' }] })
  const plan: WorldCommand[] = [
    { type: 'entity.setInteraction', id: 'altar', interaction: { prompt: '祭坛', range: 2.5, color: [0.2,0.8,1] } },
    { type: 'entity.setColor', id: 'altar', color: [0.2,0.8,1] },
  ]
  const p = s.previewBatch(plan)
  expect(p.ok).toBe(true)
  expect(s.dispatchBatch(plan)).toEqual({ ok: true, revision: 5, applied: 2 })
  expect(s.getSnapshot().entities.find(e => e.id === 'altar')!.interaction?.prompt).toBe('祭坛')
  expect(s.undo()).toBe(true)
  expect(s.getSnapshot().entities.find(e => e.id === 'altar')).not.toHaveProperty('interaction')
  expect(s.undo()).toBe(true)
  expect(s.getSnapshot().entities.find(e => e.id === 'heart')).not.toHaveProperty('interaction')
})

test('describeCommand and prompts understand interactions', () => {
  const interaction = { prompt: '点亮金心', range: 5, color: [1,0.72,0.18] as [number,number,number] }
  const text = describeCommand({ type: 'entity.setInteraction', id: 'heart', interaction })
  expect(text).toContain('heart')
  expect(text).toContain('点亮金心')
  expect(text).toContain('5')
  expect(describeCommand({ type: 'entity.setInteraction', id: 'heart', interaction: null })).toContain('清除')
  for (const malformed of [undefined, null, {}, { type: 'entity.setInteraction', id: 'a' },
    { type: 'entity.setInteraction', id: 'a', interaction: { prompt: '', range: 1, color: [1,0,0] } },
    { type: 'entity.setInteraction', id: 'a', interaction: { prompt: 'x', range: 21, color: [1,0,0] } },
    { type: 'entity.setInteraction', id: 'a', interaction: { prompt: 'x', range: 1, color: [2,0,0] } }]) {
    expect(describeCommand(malformed)).toMatch(/无效命令|未知命令/)
  }
  const base = validate(source)
  if (!base.ok) throw Error('source invalid')
  const editPrompt = buildEditPrompt(base.world, '让心形可交互')
  expect(editPrompt).toContain('entity.setInteraction')
  expect(editPrompt).toContain('"interaction":{"prompt":"点亮金心"')
  expect(buildNewWorldPrompt('做个塔')).toContain('interaction')
  const plan = parseAiReply(JSON.stringify({ kind: 'worldloom.ai-plan', version: 1,
    commands: [{ type: 'entity.setInteraction', id: 'heart', interaction }] }))
  expect(plan).toMatchObject({ ok: true, reply: { kind: 'plan' } })
  if (plan.ok && plan.reply.kind === 'plan') {
    expect(createWorldStore(base.world).previewBatch(plan.reply.plan.commands).ok).toBe(true)
  }
  const worldReply = parseAiReply(JSON.stringify(source))
  expect(worldReply).toMatchObject({ ok: true, reply: { kind: 'world' } })
})
