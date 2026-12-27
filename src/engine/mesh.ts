import type { Entity, Vec } from '../world/types'
import { cross, model, normalize, transform } from './math'

type Vertex = { p:Vec, normal:Vec, uv:number[] }
const quad = [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]
const up:Vec = [0,1,0]
function faces(normals:Vec[], offset=.5):Vertex[] {
  return normals.flatMap(normal=>{
    const u:Vec = normal[0] ? [0,0,1] : [1,0,0]
    const v = cross(normal,u)
    return quad.map(([a,b])=>({
      p:normal.map((x,i)=>x*offset+(a-.5)*u[i]+(b-.5)*v[i]) as Vec,
      normal, uv:[a,b],
    }))
  })
}
function cylinder():Vertex[] {
  const out:Vertex[]=[]
  for(let i=0;i<32;i++) {
    const rim = (j:number,y:number):Vertex=>{
      const angle=j*Math.PI/16
      const x=Math.cos(angle), z=-Math.sin(angle)
      return {p:[x/2,y,z/2],normal:[x,0,z],uv:[angle/2,y+.5]}
    }
    for(const [a,b] of quad) out.push(rim(i+a,b-.5))
    for(const sign of [1,-1]) {
      const normal:Vec=[0,sign,0]
      out.push({p:[0,sign/2,0],normal,uv:[.5,.5]})
      for(const j of sign>0?[i,i+1]:[i+1,i]){
        const {p}=rim(j,sign/2)
        out.push({p,normal,uv:[p[0]+.5,p[2]+.5]})
      }
    }
  }
  return out
}
export const meshes = {
  box:faces([[1,0,0],[-1,0,0],up,[0,-1,0],[0,0,1],[0,0,-1]]),
  plane:faces([up],0), cylinder:cylinder(),
}
export const stride=12
export const linear = (rgb:Vec) => rgb.map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)

// Bake static transforms once per valid world. Interleave position, linear color,
// inverse-transpose normal, scaled local UV and pattern for one draw.
export function vertices(entities:Entity[]) {
  const data=new Float32Array(stride*entities.reduce((n,e)=>n+meshes[e.primitive].length,0))
  let offset=0
  for(const e of entities) {
    const m=model(e.position,e.rotationDegrees,e.scale)
    const rotation=model([0,0,0],e.rotationDegrees,[1,1,1])
    const color=linear(e.color)
    const pattern={none:0,checker:1,grid:2}[e.material.pattern]
    for(const {p,normal,uv} of meshes[e.primitive]){
      const n=normalize(normal.map((x,i)=>x/e.scale[i]) as Vec)
      const [sx,sy,sz]=e.scale
      const axes = e.primitive==='cylinder'
        ? normal[1] ? [sx,sz] : [(sx+sz)/2,sy]
        : [normal[0]?sz:sx,normal[1]?sz:sy]
      const coords=uv.map((x,i)=>x*axes[i]/e.material.patternScale)
      data.set([...transform(m,p),...color,...transform(rotation,n,0),...coords,pattern],offset)
      offset+=stride
    }
  }
  return data
}
