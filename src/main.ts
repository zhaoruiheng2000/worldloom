import { renderer } from './engine/renderer'
import { Camera } from './engine/camera'
import { input } from './app/input'
import { loader } from './app/hot-reload'
import { createAssetRegistry } from './app/assets'
import { ready, report, retry, status } from './app/hud'
import { createWorldStore, type WorldStore } from './edit'
import { parseWorld } from './world/load'
import type { World, WorldError, Vec } from './world/types'
import { element, panel } from './editor/panel'
import { pick, screenRay } from './editor/pick'
import {
  PLAYER, createPlayer, makeSolids, respawnPlayer, stepPlayer,
  type AABB, type PlayerState,
} from './play/player'
import { nearestInteraction } from './play/interact'

async function start() {
  const canvas = document.querySelector('canvas')!
  const assets = createAssetRegistry(() => document.baseURI)
  const gpu = await renderer(canvas, assets.resolve)
  let store: WorldStore | undefined
  let camera: Camera | undefined
  let editor: ReturnType<typeof panel> | undefined
  let mode: 'fly' | 'edit' | 'play' = 'fly'
  let selected: string | undefined
  let pending: string | undefined
  let player: PlayerState | undefined
  let solids: AABB[] = []
  let spawn: Vec = [0, 0, 0]
  let interactHeld = false
  let promptText = ''
  const toggle = element('btn-edit-mode')
  const playBtn = element('btn-play-mode')
  const crosshair = element('crosshair')
  const interactPrompt = element('interact-prompt')
  const playHints = element('play-hints')
  const editorPanel = element('editor-panel')
  const notice = element('hot-reload-notice')

  function select(id?: string) {
    selected = id
    editor?.selection()
  }
  function resetCamera() {
    if (store) camera = new Camera(store.getSnapshot().camera)
  }
  function syncCamera() {
    if (!camera || !player) return
    const [px, py, pz] = player.position
    camera.view.position = [px, py + PLAYER.eyeHeight, pz]
    const cp = Math.cos(camera.pitch)
    camera.view.target = [
      px + cp * Math.sin(camera.yaw),
      py + PLAYER.eyeHeight + Math.sin(camera.pitch),
      pz - cp * Math.cos(camera.yaw),
    ]
  }
  function resetAction() {
    if (mode === 'play' && player) {
      respawnPlayer(player, spawn)
      interactHeld = false
      syncCamera()
    } else resetCamera()
  }
  const controls = input(canvas, () => camera, resetAction, e => {
    if (mode !== 'edit' || !camera || !store) return
    const rect = canvas.getBoundingClientRect()
    const ray = screenRay(camera.view, e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height)
    select(pick(ray, store.getSnapshot().entities))
  })

  function enterPlay() {
    if (!store || !camera || mode !== 'fly') return
    const snapshot = store.getSnapshot()
    solids = makeSolids(snapshot.entities)
    camera = new Camera(snapshot.camera)
    player = createPlayer(snapshot.camera, solids)
    spawn = [player.position[0], player.position[1], player.position[2]]
    mode = 'play'
    controls.setMode('play')
    playBtn.textContent = '结束游玩'
    toggle.hidden = true
    crosshair.hidden = false
    playHints.hidden = false
    interactHeld = false
    promptText = ''
    interactPrompt.hidden = true
    select()
    syncCamera()
  }
  function exitPlay() {
    mode = 'fly'
    controls.setMode('fly')
    player = undefined
    interactHeld = false
    promptText = ''
    crosshair.hidden = true
    playHints.hidden = true
    interactPrompt.hidden = true
    playBtn.textContent = '开始游玩'
    toggle.hidden = false
    resetCamera()
  }
  function toggleEdit() {
    if (mode === 'play' || !store) return
    if (mode === 'fly') {
      mode = 'edit'
      controls.setMode('edit')
      document.body.classList.toggle('editing', true)
      editorPanel.hidden = false
      toggle.textContent = '完成编辑'
      element('editor-head').append(toggle)
      playBtn.hidden = true
      editor ??= panel(store, () => camera!.view, resetCamera, () => selected, select, assets)
      editor.refresh()
    } else {
      mode = 'fly'
      controls.setMode('fly')
      document.body.classList.toggle('editing', false)
      editorPanel.hidden = true
      toggle.textContent = '编辑世界'
      document.body.append(toggle)
      playBtn.hidden = false
      select()
    }
  }
  toggle.onclick = toggleEdit
  playBtn.onclick = () => { if (mode === 'play') exitPlay(); else enterPlay() }

  function present(snapshot: Readonly<World>) {
    gpu.replace(snapshot)
    camera ??= new Camera(snapshot.camera)
    solids = makeSolids(snapshot.entities)
    ready(snapshot.meta.name)
    toggle.hidden = mode === 'play'
    playBtn.hidden = mode === 'edit'
    if (!snapshot.entities.some(e => e.id === selected)) selected = undefined
    editor?.showErrors([])
    if (mode === 'edit') editor?.refresh()
  }
  function onError(errors: WorldError[]) {
    if (mode === 'edit' && editor) editor.showErrors(errors)
    else report(errors, !!store)
  }
  element('btn-reload-disk').onclick = () => {
    if (!store || pending === undefined) return
    const result = store.load(pending)
    if (!result.ok) return onError(result.errors)
    assets.clear()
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
      else assets.clear()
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
    const dt = Math.max(0, now - previous) / 1000
    previous = now
    if (mode === 'play' && player && camera && store) {
      const keys = controls.keys
      stepPlayer(player, camera.yaw, {
        forward: keys.has('KeyW'), back: keys.has('KeyS'),
        left: keys.has('KeyA'), right: keys.has('KeyD'),
        jump: keys.has('Space'),
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      }, dt, solids, spawn)
      syncCamera()
      const snapshot = store.getSnapshot()
      const center: Vec = [
        player.position[0],
        player.position[1] + PLAYER.eyeHeight / 2,
        player.position[2],
      ]
      const hit = nearestInteraction(snapshot.entities, center)
      const active = !!hit && hit.entity.color.some((value, i) => value !== hit.entity.interaction!.color[i])
      const text = active && hit ? `按 E：${hit.entity.interaction!.prompt}` : ''
      if (text !== promptText) {
        promptText = text
        interactPrompt.hidden = !text
        interactPrompt.textContent = text
      }
      const eDown = keys.has('KeyE')
      if (eDown && !interactHeld && active && hit) {
        const result = store.dispatch({
          type: 'entity.setColor', id: hit.entity.id, color: hit.entity.interaction!.color,
        })
        if (!result.ok) console.error('交互失败', result.errors)
      }
      interactHeld = eDown
      gpu.draw(camera.view, undefined)
    } else {
      interactHeld = false
      if (camera) {
        camera.move(controls.keys, dt)
        gpu.draw(camera.view, selected)
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch(e => {
  status.hidden = false
  status.textContent = '无法启动 WebGPU。请使用最新版 Chrome 或 Edge，开启硬件加速后重新加载。' + String(e)
})
