import type { Camera } from '../engine/camera'

export function input(canvas: HTMLCanvasElement, current: () => Camera | undefined,
                      reset: () => void, select: (event: MouseEvent) => void) {
  const keys = new Set<string>()
  let editing = false
  let dragging = false
  const locked = () => document.pointerLockElement === canvas
  const hint = document.querySelector('#lock')!
  function clear() {
    keys.clear()
    dragging = false
  }
  function update() {
    clear()
    if (editing && locked()) document.exitPointerLock()
    hint.textContent = editing ? '左键点选 · 右键拖动环顾' : locked() ? '鼠标环顾' : '点击画面开始'
  }
  function denied() {
    if (!editing) hint.textContent = '锁定失败，请再次点击'
  }
  canvas.onclick = async e => {
    if (!current() || e.button !== 0) return
    if (editing) return select(e)
    try { await canvas.requestPointerLock() } catch { denied() }
  }
  canvas.oncontextmenu = e => { if (editing) e.preventDefault() }
  canvas.onmousedown = e => {
    if (editing && e.button === 2) dragging = true
  }
  document.addEventListener('mouseup', e => { if (e.button === 2) dragging = false })
  document.addEventListener('pointerlockerror', denied)
  document.addEventListener('pointerlockchange', update)
  document.addEventListener('mousemove', e => {
    if (editing ? dragging && (e.buttons & 2) : locked()) current()?.turn(e.movementX, e.movementY)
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
  return { keys, setEditing(value: boolean) { editing = value; update() } }
}
