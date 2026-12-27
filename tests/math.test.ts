import {expect,test} from 'vitest'
import {identity,mul,normalize,dot,cross,sub,perspective,ortho,lookAt,model,transform} from '../src/engine/math'
import {meshes,vertices,stride,linear} from '../src/engine/mesh'
import {worldBounds,boundingSphere,entityBounds} from '../src/engine/bounds'
import {Camera} from '../src/engine/camera'
import type {Entity,World} from '../src/world/types'

test('vectors and matrix order T Ry Rx Rz S',()=>{
  expect(normalize([3,4,0])).toEqual([.6,.8,0])
  expect(dot([1,2,3],[4,5,6])).toBe(32)
  const m=model([1,2,3],[90,90,90],[2,3,4])
  expect(mul(m,identity())).toEqual(mul(identity(),m))
  expect(mul(identity(),m)).toEqual(m)
  // (2,3,4) -> (-3,2,4) -> (-3,-4,2) -> (2,-4,3)
  transform(m,[1,1,1]).forEach((v,i)=>expect(v).toBeCloseTo([3,-2,6][i]))
})
test('view and WebGPU depth',()=>{
  const view=lookAt([1,2,3],[0,2,3])
  expect(transform(view,[0,2,3])).toEqual([0,0,-1])
  const p=perspective(90,2,1,10)
  expect(p[0]).toBeCloseTo(.5)
  expect(p[5]).toBeCloseTo(1)
  expect(transform(p,[0,0,-1])[2]).toBeCloseTo(0)
  expect(transform(p,[0,0,-10])[2]/10).toBeCloseTo(1)
})
test('orthographic projection maps view-space near/far to WebGPU 0/1',()=>{
  const m=ortho(-2,2,-2,2,1,10)
  const near=transform(m,[0,0,-1]), far=transform(m,[0,0,-10])
  expect(near[0]).toBeCloseTo(0); expect(near[1]).toBeCloseTo(0); expect(near[2]).toBeCloseTo(0)
  expect(far[0]).toBeCloseTo(0); expect(far[1]).toBeCloseTo(0); expect(far[2]).toBeCloseTo(1)
  expect(transform(m,[2,2,-1])[0]).toBeCloseTo(1)
  expect(transform(m,[-2,-2,-1])[1]).toBeCloseTo(-1)
})
test('world bounds union entities and produce a bounding sphere for shadows',()=>{
  const box=(id:string,x:number):Entity=>({id,primitive:'box',position:[x,0,0],rotationDegrees:[0,0,0],
    scale:[2,2,2],color:[1,1,1],material:{pattern:'none',patternScale:1}})
  const bounds=worldBounds([box('a',0),box('b',4)])!
  expect(bounds.min).toEqual([-1,-1,-1])
  expect(bounds.max).toEqual([5,1,1])
  const sphere=boundingSphere(bounds)
  expect(sphere.center).toEqual([2,0,0])
  expect(sphere.radius).toBeCloseTo(Math.sqrt(11))
  expect(worldBounds([])).toBeUndefined()
  expect(entityBounds({...box('p',0),primitive:'plane'}).max[1]).toBeCloseTo(.0005)
})
test('unit dimensions, outward winding and single-sided horizontal plane',()=>{
  expect(meshes.plane).toHaveLength(6)
  expect(meshes.box).toHaveLength(36)
  expect(meshes.cylinder).toHaveLength(32*12)
  for(const v of meshes.plane) expect(v.p[1]).toBe(0)
  for(const mesh of Object.values(meshes)) for(let i=0;i<mesh.length;i+=3){
    const [a,b,c]=mesh.slice(i,i+3)
    expect(dot(cross(sub(b.p,a.p),sub(c.p,a.p)),a.normal)).toBeGreaterThan(0)
    expect(Math.max(...a.p.map(Math.abs))).toBeLessThanOrEqual(.5)
  }
  expect(linear([0,.5,1])[1]).toBeCloseTo(.214,3)
})
test('maximum cylinder batch',()=>{
  const entity:Entity={id:'stone',primitive:'cylinder',scale:[1,2,3],position:[0,1,0],
    rotationDegrees:[0,0,0],color:[1,1,1],material:{pattern:'none',patternScale:1}}
  expect(vertices(Array(500).fill(entity))).toHaveLength(500*384*stride)
})
const source:World['camera']={position:[0,0,0],target:[0,0,-1],near:.1,far:30,fovDegrees:60}
test.each(['KeyW','KeyS','KeyD','KeyA','KeyQ','KeyE'])('movement %s',key=>{
  const cam=new Camera(source)
  cam.move(new Set([key]),1)
  expect(Math.hypot(...cam.view.position)).toBeCloseTo(.4)
  cam.move(new Set([key,'ShiftLeft']),.1)
  expect(Math.hypot(...cam.view.position)).toBeCloseTo(1.6)
  cam.turn(50,99999)
  expect(cam.pitch).toBeCloseTo(-89*Math.PI/180)
  expect(new Camera(source).view.position).toEqual([0,0,0])
})
