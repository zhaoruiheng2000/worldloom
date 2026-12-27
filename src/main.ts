import { renderer } from './engine/renderer'
import { Camera } from './engine/camera'
import { input } from './app/input'
import { loader } from './app/hot-reload'
import { ready, report, retry, status } from './app/hud'
import { createWorldStore, type WorldStore } from './edit'
import { parseWorld } from './world/load'
import type { World, WorldError } from './world/types'
import { element, panel } from './editor/panel'
import { pick, screenRay } from './editor/pick'

async function start() {
  const canvas = document.querySelector('canvas')!
  const gpu = await renderer(canvas)
  let store: WorldStore | undefined
  let camera: Camera | undefined
  let editor: ReturnType<typeof panel> | undefined
  let editing = false
  let selected: string | undefined
  let pending: string | undefined
  const toggle = element('btn-edit-mode')
  const notice = element('hot-reload-notice')

  function select(id?: string) {
    selected = id
    editor?.selection()
  }
  function reset() {
    if (store) camera = new Camera(store.getSnapshot().camera)
  }
  const controls = input(canvas, () => camera, reset, e => {
    if (!camera || !store) return
    const rect = canvas.getBoundingClientRect()
    const ray = screenRay(camera.view, e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height)
    select(pick(ray, store.getSnapshot().entities))
  })
  toggle.onclick = () => {
    if (!store) return
    editing = !editing
    controls.setEditing(editing)
    document.body.classList.toggle('editing', editing)
    element('editor-panel').hidden = !editing
    toggle.textContent = editing ? '完成编辑' : '编辑世界'
    if (editing) {
      element('editor-head').append(toggle)
      editor ??= panel(store, () => camera!.view, reset, () => selected, select)
      editor.refresh()
    } else {
      document.body.append(toggle)
      select()
    }
  }
  function present(snapshot: Readonly<World>) {
    gpu.replace(snapshot)
    camera ??= new Camera(snapshot.camera)
    ready(snapshot.meta.name)
    toggle.hidden = false
    if (!snapshot.entities.some(e => e.id === selected)) selected = undefined
    editor?.showErrors([])
    if (editing) editor?.refresh()
  }
  function onError(errors: WorldError[]) {
    if (editing && editor) editor.showErrors(errors)
    else report(errors, !!store)
  }
  element('btn-reload-disk').onclick = () => {
    if (!store || pending === undefined) return
    const result = store.load(pending)
    if (!result.ok) return onError(result.errors)
    pending = undefined
    notice.hidden = true
    select()
  }
  const reload = loader(text => {
    if (store) {
      if (pending !== undefined || store.isDirty()) {
        pending = text
        notice.hidden = false
        return
      }
      const result = store.load(text)
      if (!result.ok) onError(result.errors)
      return
    }
    const result = parseWorld(text)
    if (!result.ok) return onError(result.errors)
    store = createWorldStore(result.world)
    store.subscribe(present)
    present(store.getSnapshot())
  }, onError)
  retry.onclick = reload
  await reload()
  let previous = performance.now()
  function frame(now: number) {
    if (camera) {
      camera.move(controls.keys, Math.max(0, now - previous) / 1000)
      gpu.draw(camera.view, selected)
    }
    previous = now
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch(e => {
  status.hidden = false
  status.textContent = '无法启动 WebGPU。请使用最新版 Chrome 或 Edge，开启硬件加速后重新加载。' + String(e)
})
