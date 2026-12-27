import { expect, test } from 'vitest'
import { buildEditPrompt, buildNewWorldPrompt, parseAiReply } from '../src/ai'
import { createWorldStore } from '../src/edit'
import { validate } from '../src/world/validate'
import source from '../worlds/tower-floor-01.world.json'

const request = '  云海\n金色  '
test('编辑提示包含完整上下文，示例可预览、提交和撤销', () => {
  const r = validate(source)
  if (!r.ok) throw Error('示例无效')
  const s = createWorldStore(r.world)
  const before = s.getSnapshot()
  const text = buildEditPrompt(before, request)
  expect(text).toBe(buildEditPrompt(before, request))
  for (const key of [request,'只输出一个 JSON','worldloom.ai-plan','version','summary','commands','1..200',
    'entity.add','entity.remove','entity.setTransform','entity.setColor','entity.setMaterial','entity.setName',
    'meta.setName','patternScale','整体替换','null','500','0..1','entity-001',before.meta.name,'camera','fovDegrees','sky','lighting','fog'])
    expect(text).toContain(key)
  expect(before.entities).toHaveLength(120)
  for (const e of before.entities) expect(text).toContain(JSON.stringify(e))
  const p = parseAiReply(text.split('示例：\n')[1].split('\n')[0])
  if (!p.ok || p.reply.kind !== 'plan') throw Error('示例计划无效')
  const { commands } = p.reply.plan
  expect(s.previewBatch(commands).ok).toBe(true)
  expect(s.dispatchBatch(commands).ok).toBe(true)
  expect(s.undo()).toBe(true)
  expect(s.getSnapshot()).toBe(before)
})

test('新世界提示包含契约，最小示例可独立载入', () => {
  const text = buildNewWorldPrompt(request)
  expect(text).toBe(buildNewWorldPrompt(request))
  for (const key of [request,'只输出一个完整 .world.json','JSON','schemaVersion','meta.name','sky','topColor',
    'bottomColor','lighting.ambient','lighting.sun','direction','fog','density','camera','target','fovDegrees',
    'near','far','entities','1..500','^[a-z][a-z0-9_-]{0,63}$','rotationDegrees','patternScale','+Y','未知'])
    expect(text).toContain(key)
  const r = parseAiReply(text.split('最小示例：\n')[1])
  expect(r).toMatchObject({ok:true,reply:{kind:'world',world:{entities:[{scale:[1,1,1]}]}}})
})
