import type { Camera } from '../engine/camera'

export type InputMode = 'fly' | 'edit' | 'play'

export function input(canvas: HTMLCanvasElement, current: () => Camera | undefined,
                      reset: () => void, select: (event: MouseEvent) => void) {
  const keys = new Set<string>()
  let mode: InputMode = 'fly'
  let dragging = false
  const locked = () => document.pointerLockElement === canvas
  const hint = document.querySelector('#lock')!
  function clear() {
    keys.clear()
    dragging = false
  }
  function update() {
    clear()
    if (mode === 'edit' && locked()) document.exitPointerLock()
    hint.textContent = mode === 'edit'
      ? '左键点选 · 右键拖动环顾'
      : locked() ? '鼠标环顾' : mode === 'play' ? '点击画面开始游玩' : '点击画面开始'
  }
  function denied() {
    if (mode !== 'edit') hint.textContent = '锁定失败，请再次点击'
  }
  canvas.onclick = async e => {
    if (!current() || e.button !== 0) return
    if (mode === 'edit') return select(e)
    try { await canvas.requestPointerLock() } catch { denied() }
  }
  canvas.oncontextmenu = e => { if (mode === 'edit') e.preventDefault() }
  canvas.onmousedown = e => {
    if (mode === 'edit' && e.button === 2) dragging = true
  }
  document.addEventListener('mouseup', e => { if (e.button === 2) dragging = false })
  document.addEventListener('pointerlockerror', denied)
  document.addEventListener('pointerlockchange', update)
  document.addEventListener('mousemove', e => {
    if (mode === 'edit' ? dragging && (e.buttons & 2) : locked()) current()?.turn(e.movementX, e.movementY)
  })
  const inForm = () => document.activeElement?.closest('input, textarea, select, [contenteditable]')
  document.addEventListener('focusin', () => { if (inForm()) clear() })
  window.addEventListener('keydown', e => {
    if (inForm() || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'KeyR' && !e.repeat) reset()
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('blur', clear)
  return {
    keys,
    setMode(value: InputMode) { mode = value; update() },
    getMode: () => mode,
  }
}
