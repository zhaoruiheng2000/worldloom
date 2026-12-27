import {renderer} from './engine/renderer'
import {Camera} from './engine/camera'
import {input} from './app/input'
import {loader} from './app/hot-reload'
import {ready,report,retry,status} from './app/hud'
import {createWorldStore, type WorldStore} from './edit'
import {parseWorld} from './world/load'
import type {World, WorldError} from './world/types'

async function start() {
  const canvas=document.querySelector('canvas')!
  const gpu=await renderer(canvas)
  let store:WorldStore|undefined
  let camera:Camera|undefined
  const keys=input(canvas,()=>camera,()=>{
    if(store) camera=new Camera(store.getSnapshot().camera)
  })
  function present(snapshot:Readonly<World>) {
    gpu.replace(snapshot)
    camera??=new Camera(snapshot.camera)
    ready(snapshot.meta.name)
  }
  const onError=(errors:WorldError[])=>report(errors,!!store)
  const reload=loader(text=>{
    if(store) {
      const result=store.load(text)
      if(!result.ok) onError(result.errors)
      return
    }
    const result=parseWorld(text)
    if(!result.ok) return onError(result.errors)
    store=createWorldStore(result.world)
    store.subscribe(present)
    present(store.getSnapshot())
  },onError)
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
