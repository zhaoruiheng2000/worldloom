import {renderer} from './engine/renderer'
import {Camera} from './engine/camera'
import {input} from './app/input'
import {loader} from './app/hot-reload'
import {ready,report,retry,status} from './app/hud'
import type {World} from './world/types'

async function start() {
  const canvas=document.querySelector('canvas')!
  const gpu=await renderer(canvas)
  let source:World['camera']|undefined
  let camera:Camera|undefined
  const keys=input(canvas,()=>camera,()=>{ if(source) camera=new Camera(source) })
  const reload=loader(result=>{
    if(!result.ok) return report(result.errors,!!camera)
    gpu.replace(result.world)
    source=result.world.camera
    camera??=new Camera(source)
    ready(result.world.meta.name)
  })
  retry.onclick=reload
  await reload()
  let previous=performance.now()
  function frame(now:number) {
    if(camera) {
      camera.move(keys,Math.max(0,now-previous)/1000)
      gpu.draw(camera.view)
    }
    previous=now
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch(e=>{
  status.hidden=false
  status.textContent='无法启动 WebGPU。请使用最新版 Chrome 或 Edge，开启硬件加速后重新加载。'+String(e)
})
