import type { World,Vec } from '../world/types'
import { normalize,rad,sub } from './math'

export class Camera {
  view:World['camera']
  yaw:number
  pitch:number

  constructor(source:World['camera']) {
    this.view=structuredClone(source)
    const [x,y,z]=sub(source.target,source.position)
    this.yaw=x || z ? Math.atan2(x,-z) : 0
    this.pitch=Math.atan2(y,Math.hypot(x,z))
  }

  turn(dx:number,dy:number) {
    this.yaw+=dx*.002
    this.pitch=Math.max(-rad(89),Math.min(rad(89),this.pitch-dy*.002))
    const h=Math.cos(this.pitch)
    const [x,y,z]=this.view.position
    this.view.target=[x+h*Math.sin(this.yaw),y+Math.sin(this.pitch),z-h*Math.cos(this.yaw)]
  }

  move(keys:ReadonlySet<string>,dt:number) {
    const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
    const f=axis('KeyW','KeyS'), r=axis('KeyD','KeyA'), y=axis('KeyE','KeyQ')
    if(!f && !r && !y) return
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    const direction:Vec=normalize([f*s+r*c,y,-f*c+r*s])
    const distance=(keys.has('ShiftLeft')||keys.has('ShiftRight')?12:4)*Math.min(.1,dt)
    for(const point of [this.view.position,this.view.target])
      direction.forEach((v,i)=>point[i]+=v*distance)
  }
}
