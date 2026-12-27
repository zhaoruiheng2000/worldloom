import { expect, test } from 'vitest'
import { describeCommand, parseAiReply } from '../src/ai'
import { createWorldStore } from '../src/edit'
import { validate } from '../src/world/validate'
import source from '../worlds/tower-floor-01.world.json'

const plan = {kind:'worldloom.ai-plan', version:1, commands:[{type:'meta.setName', name:'云'}]}
const raw = JSON.stringify(plan)
const fence = '```'
test.each([raw, fence+'json\r\n'+raw+'\r\n'+fence, fence+'\n'+raw+'\n'+fence])('接受完整回复 %s', text => {
  expect(parseAiReply(' '+text+'\n')).toEqual({ok:true,reply:{kind:'plan',plan}})
})

test.each([null, [], '', '乱码', 'null', '[]', '0', '说明'+raw, raw+'说明',
  fence+'json\n'+raw+'\n'+fence+'\n'+fence+'\n{}\n'+fence])('拒绝非对象或夹杂文本 %j', value => {
  expect(parseAiReply(value as string)).toMatchObject({ok:false,errors:[{code:'PARSE_ERROR',path:'$'}]})
})

test.each([
  [{},'$'], [{kind:null},'$.kind'], [{...plan,version:'1'},'$.version'],
  [{...plan,extra:true},'$.extra'], [{...plan,summary:null},'$.summary'],
  [{...plan,summary:'云'.repeat(501)},'$.summary'],
  [{...plan,commands:[]},'$.commands'], [{...plan,commands:{}},'$.commands'],
  [{...plan,commands:Array(201).fill({type:'a'})},'$.commands'],
  [{...plan,commands:[[]]},'$.commands[0]'], [{...plan,commands:[{}]},'$.commands[0].type'],
] as const)('信封字段定位 %s', (value,path) => {
  expect(parseAiReply(JSON.stringify(value))).toMatchObject({ok:false,errors:[{code:'SCHEMA_ERROR',path}]})
})

test('收集多项错误，允许边界长度，命令语义交给 Store', () => {
  const bad = parseAiReply(JSON.stringify({...plan,version:2,summary:3,commands:[null,{type:4}]}))
  expect(!bad.ok && bad.errors.map(e=>e.path)).toEqual(['$.version','$.summary','$.commands[0]','$.commands[1].type'])
  const r = parseAiReply(JSON.stringify({...plan,summary:'🌙'.repeat(500),commands:Array(200).fill({type:'unknown'})}))
  const world = validate(source)
  if (!r.ok || r.reply.kind !== 'plan' || !world.ok) throw Error('解析失败')
  expect(createWorldStore(world.world).previewBatch(r.reply.plan.commands)).toMatchObject({ok:false,failedIndex:0})
})

test('世界按 schemaVersion 优先分流，保留默认值与原错误', () => {
  const result = validate(source)
  if (!result.ok) throw Error('示例无效')
  expect(parseAiReply(JSON.stringify(source))).toEqual({ok:true,reply:{kind:'world',world:result.world}})
  for (const bad of [{...source,kind:plan.kind},{...source,camera:{...source.camera,near:-1}}])
    expect(parseAiReply(JSON.stringify(bad))).toEqual(validate(bad))
})

test('七类描述包含操作与关键值', () => {
  const id = 'orb'
  expect(describeCommand({type:'entity.add',entity:{primitive:'box',color:[1,1,1]}})).toMatch(/box.*自动生成/)
  expect(describeCommand({type:'entity.remove',id})).toMatch(/删除.*orb/)
  expect(describeCommand({type:'entity.setName',id,name:'星'})).toMatch(/orb.*星/)
  expect(describeCommand({type:'entity.setName',id,name:null})).toContain('清除')
  expect(describeCommand({type:'entity.setColor',id,color:[1,0,0]})).toMatch(/orb.*1,0,0/)
  expect(describeCommand({type:'entity.setMaterial',id,material:{pattern:'grid',patternScale:2}})).toMatch(/orb.*grid.*2/)
  expect(describeCommand({type:'entity.setTransform',id,position:[1,2,3],scale:[2,2,2]})).toMatch(/orb.*position.*1,2,3.*scale/)
  expect(describeCommand(plan.commands[0])).toContain('云')
})

test('畸形命令安全降级', () => {
  for (const c of [null,1,[],{}, {type:'unknown',id:'a'}, {type:'entity.add'}, {type:'entity.remove'},
    {type:'entity.setColor',id:'a'}, {type:'entity.setTransform',id:'a'}, {type:'entity.setMaterial',id:'a'},
    {type:'entity.add',entity:{primitive:'box',color:[0,0,0],scale:[0,1,1]}},
    {get type(): never { throw Error() }}]) expect(describeCommand(c)).toMatch(/未知命令|无效命令/)
})
