import type {Camera} from '../engine/camera'

export function input(canvas:HTMLCanvasElement, current:()=>Camera|undefined, reset:()=>void) {
  const keys=new Set<string>()
  const locked=()=>document.pointerLockElement===canvas
  const hint=document.querySelector('#lock')!
  const denied=()=>hint.textContent='锁定失败，请再次点击'
  canvas.onclick=async ()=>{
    if(!current()) return
    try {await canvas.requestPointerLock()} catch {denied()}
  }
  document.addEventListener('pointerlockerror',denied)
  document.addEventListener('pointerlockchange',()=>{
    keys.clear()
    hint.textContent=locked()?'鼠标环顾':'点击画面开始'
  })
  document.addEventListener('mousemove',e=>{
    if(locked()) current()?.turn(e.movementX,e.movementY)
  })
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey) return
    if(e.code==='KeyR' && !e.repeat) reset()
    keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  return keys
}
