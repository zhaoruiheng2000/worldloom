import {readWorld} from '../world/load'
import type {WorldError} from '../world/types'

export function loader(apply:(text:string)=>void, onError:(errors:WorldError[])=>void) {
  let previous:string|undefined
  let sequence=0, busy=false
  async function refresh(force=false) {
    if(busy) return
    busy=true
    try {
      const text=await readWorld(sequence++)
      if(force || text!==previous) {
        apply(text)
        previous=text
      }
    } catch(e) {
      previous=undefined
      onError([{code:'PARSE_ERROR', path:'$', message:'读取世界失败，请检查本地文件。'+String(e)}])
    } finally {
      busy=false
    }
  }
  if(import.meta.env.DEV) window.setInterval(()=>void refresh(),1000)
  return ()=>refresh(true)
}
