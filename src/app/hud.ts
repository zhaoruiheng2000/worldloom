import type {WorldError} from '../world/types'

const panel=document.querySelector<HTMLElement>('#error-panel')!
export const retry=panel.querySelector('button')!
export const status=document.querySelector<HTMLElement>('#status-message')!
export function report(errors:WorldError[], retained:boolean) {
  status.hidden=true
  panel.hidden=false
  retry.hidden=retained
  panel.querySelector('b')!.textContent=retained?'更新失败 · 继续显示上次有效世界':'世界加载失败'
  panel.querySelector('pre')!.textContent=errors.map(e=>e.path+': '+e.message).join('\n')
  console.error(errors)
}
export function ready(name:string) {
  status.hidden=panel.hidden=true
  document.querySelector('#world-name')!.textContent=name
}
