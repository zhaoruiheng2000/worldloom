import { expect, test, vi } from 'vitest'
import { createWorldStore, type WorldCommand } from '../src/edit'
import { validate } from '../src/world/validate'
import source from '../worlds/tower-floor-01.world.json'

function setup() {
  const r = validate({ ...source, entities: source.entities.slice(0, 1) })
  if (!r.ok) throw Error('示例无效')
  return createWorldStore(r.world)
}
const commands: WorldCommand[] = [
  { type: 'entity.add', entity: { primitive: 'box', color: [0,0,0] } },
  { type: 'entity.setColor', id: 'entity-001', color: [1,0,0] },
]
const rename: WorldCommand = { type: 'meta.setName', name: '晨光' }

test('预览隔离，顺序执行，整批只发布一次并可一步往返', () => {
  const s = setup()
  const before = s.getSnapshot()
  const notify = vi.fn()
  s.subscribe(notify)
  const p = s.previewBatch(commands)
  if (!p.ok) throw Error(JSON.stringify(p))
  expect(p.applied).toBe(2)
  expect(p.world.entities[1]).toMatchObject({ id: 'entity-001', color: [1,0,0] })
  expect(Object.isFrozen(p.world.entities[1].color)).toBe(true)
  expect(s.getSnapshot()).toBe(before)
  expect([s.getRevision(), s.canUndo(), s.canRedo(), s.isDirty(), notify.mock.calls.length]).toEqual([0,false,false,false,0])
  expect(s.dispatchBatch(commands)).toEqual({ ok:true, revision:1, applied:2 })
  const after = s.getSnapshot()
  expect(after).toEqual(p.world)
  expect(after).not.toBe(p.world)
  expect(Object.isFrozen(after.entities[1])).toBe(true)
  expect(notify.mock.calls).toEqual([[after,1]])
  expect(s.isDirty()).toBe(true)
  expect(s.previewBatch(commands)).toMatchObject({ world: { entities: expect.arrayContaining([expect.objectContaining({id:'entity-002'})]) } })
  s.undo()
  expect(s.getSnapshot()).toBe(before)
  expect(s.isDirty()).toBe(false)
  s.redo()
  expect(s.getSnapshot()).toBe(after)
})

test('失败保留快照、历史两端与保存点，成功分支清空重做', () => {
  const s = setup()
  s.dispatch(rename)
  s.markSaved()
  s.dispatchBatch(commands)
  s.undo()
  const before = s.getSnapshot()
  const notify = vi.fn()
  s.subscribe(notify)
  const bad: WorldCommand = { type:'entity.remove', id:'missing' }
  const single = s.dispatch(bad)
  const batch = [...commands,bad,rename]
  const p = s.previewBatch(batch)
  expect(p).toMatchObject({ok:false,failedIndex:2})
  expect(s.dispatchBatch(batch)).toEqual({...p,revision:3})
  expect(s.dispatchBatch(batch)).toEqual({...single,failedIndex:2})
  expect(s.getSnapshot()).toBe(before)
  expect(s.getRevision()).toBe(3)
  expect(s.isDirty()).toBe(false)
  expect(notify).not.toHaveBeenCalled()
  expect(s.canUndo()).toBe(true)
  expect(s.redo()).toBe(true)
  s.undo()
  s.dispatchBatch([rename])
  expect(s.canRedo()).toBe(false)
})

test('批次边界与不可转换的命令参数', () => {
  const s = setup()
  for (const input of [null, {}, [], Array(201).fill(rename)]) {
    const batch = input as WorldCommand[]
    const p = s.previewBatch(batch)
    expect(p).toEqual({ok:false,failedIndex:-1,errors:[{code:'SEMANTIC_ERROR',path:'$',message:expect.any(String)}]})
    expect(s.dispatchBatch(batch)).toEqual({...p,revision:0})
  }
  expect(s.dispatchBatch([{type:'entity.remove',id:{toString:null}}] as unknown as WorldCommand[]))
    .toMatchObject({ok:false,failedIndex:0,revision:0})
  expect(s.dispatchBatch(Array(200).fill(rename))).toEqual({ok:true,revision:1,applied:200})
})

test('批次与单条共用 100 步上限', () => {
  const s = setup()
  s.dispatch(rename)
  for (let i=0;i<100;i++) s.dispatchBatch([rename,{...rename,name:String(i)}])
  for (let i=0;i<100;i++) expect(s.undo()).toBe(true)
  expect(s.undo()).toBe(false)
  expect(s.getSnapshot().meta.name).toBe(rename.name)
})
