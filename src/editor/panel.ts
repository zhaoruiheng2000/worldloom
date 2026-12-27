import { aiPanel } from '../ai/panel'
import type { Material, WorldCommand, WorldStore } from '../edit'
import type { Entity, Vec, World, WorldError } from '../world/types'
import { placement } from './pick'

export const element = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.querySelector<T>('#' + id)!

export function panel(store: WorldStore, view: () => World['camera'], reset: () => void,
                      selected: () => string | undefined, select: (id?: string) => void) {
  const root = element('editor-panel')
  const list = element('entity-list')
  const inspector = element('inspector')
  const errors = element('editor-errors')
  const name = element<HTMLInputElement>('meta-name')
  const file = element<HTMLInputElement>('file-import')
  const field = (key: string) =>
    inspector.querySelector<HTMLInputElement | HTMLSelectElement>('[data-field="' + key + '"]')!
  const current = () => store.getSnapshot().entities.find(e => e.id === selected())
  const vectors = ['position', 'rotationDegrees', 'scale', 'color'] as const

  function showErrors(items: WorldError[]) {
    errors.hidden = !items.length
    errors.textContent = items.map(e => e.path + ': ' + e.message).join('\n')
    if (items.length) console.error(items)
  }

  function values() {
    name.value = store.getSnapshot().meta.name
    const e = current()
    inspector.hidden = !e
    if (!e) return
    element('identity').textContent = e.id + ' · ' + e.primitive
    field('name').value = e.name ?? ''
    field('pattern').value = e.material.pattern
    field('patternScale').value = String(e.material.patternScale)
    field('texture').value = e.material.texture ?? ''
    for (const key of vectors)
      e[key].forEach((n, i) => field(key + '.' + i).value = String(n))
  }

  function selection() {
    values()
    for (const row of list.querySelectorAll('button')) {
      const active = row.value === selected()
      row.setAttribute('aria-pressed', String(active))
      if (active) {
        const delta = row.getBoundingClientRect().top - list.getBoundingClientRect().top
        if (delta < 0 || delta + row.offsetHeight > list.clientHeight)
          list.scrollTop += delta - list.clientHeight / 2
      }
    }
  }

  function refresh() {
    const { entities } = store.getSnapshot()
    const dirty = store.isDirty()
    element('dirty-indicator').textContent = dirty ? '已修改' : '未修改'
    element('dirty-indicator').classList.toggle('dirty', dirty)
    element<HTMLButtonElement>('btn-undo').disabled = !store.canUndo()
    element<HTMLButtonElement>('btn-redo').disabled = !store.canRedo()
    element('entity-count').textContent = String(entities.length)
    // Keep rows mounted across property changes so blur doesn't swallow a click.
    entities.forEach((e, i) => {
      const row = list.children[i] as HTMLButtonElement | undefined ?? document.createElement('button')
      row.value = e.id
      row.textContent = e.name ? e.name + ' · ' + e.id : e.id
      row.onclick = () => select(row.value)
      if (!row.parentNode) list.append(row)
    })
    while (list.children.length > entities.length) list.lastChild!.remove()
    selection()
  }

  function send(command: WorldCommand) {
    const result = store.dispatch(command)
    if (!result.ok) {
      values()
      showErrors(result.errors)
    }
    return result.ok
  }
  root.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing && event.target instanceof HTMLInputElement)
      event.target.blur()
  }
  name.onchange = () => send({ type: 'meta.setName', name: name.value })
  function bind(key: string, command: (e: Entity, value: string) => WorldCommand) {
    const control = field(key)
    control.onchange = () => {
      const e = current()
      if (e) send(command(e, control.value))
    }
  }
  const number = (s: string) => s === '' ? NaN : Number(s)
  bind('name', ({ id }, value) => ({ type: 'entity.setName', id, name: value || null }))
  bind('pattern', ({ id, material }, value) => ({
    type: 'entity.setMaterial', id, material: { ...material, pattern: value as Material['pattern'] }
  }))
  bind('patternScale', ({ id, material }, value) => ({
    type: 'entity.setMaterial', id, material: { ...material, patternScale: number(value) }
  }))
  bind('texture', ({ id, material }, value) => {
    const { texture: _cleared, ...rest } = material
    const texture = value.trim()
    return {
      type: 'entity.setMaterial', id,
      material: texture ? { ...rest, texture } : rest,
    }
  })
  for (const key of vectors) for (const i of [0, 1, 2]) {
    bind(key + '.' + i, (e, value) => {
      const vector: Vec = [...e[key]]
      vector[i] = number(value)
      return key === 'color'
        ? { type: 'entity.setColor', id: e.id, color: vector }
        : { type: 'entity.setTransform', id: e.id, [key]: vector }
    })
  }
  for (const primitive of ['box', 'plane', 'cylinder'] as const) {
    element('btn-add-' + primitive).onclick = () => {
      if (send({ type: 'entity.add', entity: {
        primitive, position: placement(view()), color: [.85, .88, .95]
      } })) select(store.getSnapshot().entities.at(-1)!.id)
    }
  }
  element('btn-delete').onclick = () => {
    const id = selected()
    if (id) send({ type: 'entity.remove', id })
  }
  element('btn-undo').onclick = () => store.undo()
  element('btn-redo').onclick = () => store.redo()
  element('btn-export').onclick = () => {
    const link = document.createElement('a')
    const safe = store.getSnapshot().meta.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 75)
    link.download = (safe || 'world') + '.world.json'
    link.href = URL.createObjectURL(new Blob([store.serialize()], { type: 'application/json' }))
    link.click()
    // 下载确认可能一直挂起，保留 URL 到浏览器卸载文档时自动释放。
    store.markSaved()
    showErrors([])
    refresh()
  }
  element('btn-import').onclick = () => file.click()
  function afterLoad() {
    select()
    reset()
  }
  aiPanel(store, afterLoad)
  file.onchange = async () => {
    const source = file.files?.[0]
    file.value = ''
    if (!source) return
    try {
      const result = store.load(await source.text())
      if (!result.ok) return showErrors(result.errors)
      afterLoad()
    } catch {
      showErrors([{ code: 'PARSE_ERROR', path: '$', message: '无法读取导入文件' }])
    }
  }
  return { refresh, selection, showErrors }
}
