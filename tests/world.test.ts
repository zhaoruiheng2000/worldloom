import { expect, test } from 'vitest'
import source from '../worlds/tower-floor-01.world.json'
import { validate } from '../src/world/validate'
import { parseWorld } from '../src/world/load'

const minimal={id:'first',primitive:'box',color:[0,1,0]}
const base={...source,entities:[minimal]}
test('default world and omitted fields',()=>{
  expect(validate(source).ok).toBe(true)
  const result=validate(base)
  expect(result.ok && result.world.entities[0]).toEqual({...minimal,
    position:[0,0,0],rotationDegrees:[0,0,0],scale:[1,1,1],
    material:{pattern:'none',patternScale:1}})
  expect(minimal).not.toHaveProperty('scale')
})
test.each([
  [{schemaVersion:1},'$.schemaVersion'],
  [{meta:{}},'$.meta.name'],
  [{fog:null},'$.fog'],
  [{sky:{...source.sky,extra:1}},'$.sky.extra'],
  [{entities:[]},'$.entities'],
  [{camera:{...source.camera,near:.001}},'$.camera.near'],
  [{lighting:{...source.lighting,ambient:{color:[1,1,1],intensity:5}}},'$.lighting.ambient.intensity'],
] as const)('rejects invalid world %j',(fields,path)=>{
  expect(validate({...base,...fields})).toMatchObject({ok:false,errors:[{path,code:'SCHEMA_ERROR'}]})
})
test.each([
  [{position:[0,0,10001]},'position[2]'],
  [{rotationDegrees:[Infinity,0,0]},'rotationDegrees[0]'],
  [{scale:[1,0,1]},'scale[1]'],
  [{scale:'bad'},'scale'],
  [{id:'Bad'},'id'],
  [{primitive:'ball'},'primitive'],
  [{color:[1,false,0]},'color[1]'],
  [{color:[1,1,NaN]},'color[2]'],
  [{material:{pattern:'stripes'}},'material.pattern'],
  [{material:{patternScale:.049}},'material.patternScale'],
  [{material:{typo:true}},'material.typo'],
] as const)('rejects invalid entity %j',(fields,key)=>{
  expect(validate({...base,entities:[{...minimal,...fields}]})).toMatchObject({
    ok:false,errors:[{path:'$.entities[0].'+key,code:'SCHEMA_ERROR'}]})
})
test('collects independent semantic failures',()=>{
  const result=validate({...base,entities:[minimal,minimal],
    lighting:{...base.lighting,sun:{...base.lighting.sun,direction:[0,0,0]}},
    camera:{...base.camera,near:10,far:10,target:base.camera.position}})
  expect(result).toMatchObject({ok:false,errors:[
    '$.lighting.sun.direction','$.camera.far','$.camera','$.entities[1].id'
  ].map(path=>({path,code:'SEMANTIC_ERROR'}))})
})
test('bounds and cap',()=>{
  const entities=Array.from({length:500},(_,i)=>({...minimal,id:'a'+i}))
  expect(validate({...base,entities}).ok).toBe(true)
  expect(validate({...base,entities:[...entities,minimal]})).toMatchObject({errors:[{path:'$.entities'}]})
  const invalid=validate({...base,entities:Array(80).fill({})})
  expect(!invalid.ok && invalid.errors).toHaveLength(50)
})
test('parse errors and UTF-8 byte limit',()=>{
  for(const text of ['{','null','[]','1']) expect(parseWorld(text)).toMatchObject({
    ok:false,errors:[{path:'$',code:'PARSE_ERROR'}]})
  expect(parseWorld('界'.repeat(350000))).toMatchObject({errors:[{code:'SCHEMA_ERROR'}]})
})
