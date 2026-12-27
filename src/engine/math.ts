import type { Vec } from '../world/types'
export const rad = (degrees: number) => degrees * (Math.PI / 180)
export const dot = (a: Vec,b: Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const sub = (a: Vec,b: Vec): Vec => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const cross = (a: Vec,b: Vec): Vec =>
  [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export function normalize(a: Vec): Vec {
  const m = Math.max(...a.map(Math.abs)) || 1
  const b = a.map(x=>x/m)
  const len = Math.hypot(...b) || 1
  return b.map(x=>x/len) as Vec
}

// Column-major matrices, column vectors. WebGPU depth is 0..1.
export const identity = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
export function mul(a: number[], b: number[]) {
  const out = Array(16).fill(0) as number[]
  for(let c=0;c<16;c+=4) for(let r=0;r<4;r++)
    for(let k=0;k<4;k++) out[c+r]+=a[k*4+r]*b[c+k]
  return out
}
export function perspective(fov:number, aspect:number, near:number, far:number) {
  const f = 1/Math.tan(rad(fov)/2), z = far/(near-far)
  return [f/aspect,0,0,0, 0,f,0,0, 0,0,z,-1, 0,0,z*near,0]
}
// Orthographic projection of view-space coordinates; near/far are positive
// distances in front of the camera and map to WebGPU depth 0 / 1.
export function ortho(left:number, right:number, bottom:number, top:number, near:number, far:number) {
  return [
    2/(right-left),0,0,0,
    0,2/(top-bottom),0,0,
    0,0,1/(near-far),0,
    -(right+left)/(right-left),-(top+bottom)/(top-bottom),near/(near-far),1,
  ]
}
export function lookAt(eye:Vec, target:Vec) {
  const z = normalize(sub(eye,target))
  const x:Vec = z[0] || z[2] ? normalize(cross([0,1,0],z)) : [1,0,0]
  const y = cross(z,x)
  return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
    -dot(x,eye),-dot(y,eye),-dot(z,eye),1]
}
export function model(position:Vec, rotation:Vec, scale:Vec) {
  const [x,y,z] = rotation.map(rad)
  const [a,b,c] = [x,y,z].map(Math.cos), [d,e,f] = [x,y,z].map(Math.sin)
  const t = identity()
  t.splice(12,3,...position)
  const ry = [b,0,-e,0, 0,1,0,0, e,0,b,0, 0,0,0,1]
  const rx = [1,0,0,0, 0,a,d,0, 0,-d,a,0, 0,0,0,1]
  const rz = [c,f,0,0, -f,c,0,0, 0,0,1,0, 0,0,0,1]
  const s = identity()
  scale.forEach((n,i)=>s[i*5]=n)
  return mul(t,mul(ry,mul(rx,mul(rz,s))))
}
export function transform(m:number[], v:Vec, w=1):Vec {
  return [0,1,2].map(i=>m[i]*v[0]+m[i+4]*v[1]+m[i+8]*v[2]+w*m[i+12]) as Vec
}
