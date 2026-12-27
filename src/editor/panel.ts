import { aiPanel } from '../ai/panel'
import type { AssetRegistry } from '../app/assets'
import type { Material, WorldCommand, WorldStore } from '../edit'
import type { Entity, Vec, World, WorldError } from '../world/types'
import { parseWorld, readWorld } from '../world/load'
import { collectWorldAssets } from '../package/browser'
import { buildWorldPack, readWorldFile } from '../package/pack'
import { diffWorlds, formatWorldDiff } from '../diff/world-diff'
import { placement } from './pick'

export const element = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.querySelector<T>('#' + id)!

export function panel(store: WorldStore, view: () => World['camera'], reset: () => void,
                      selected: () => string | undefined, select: (id?: string) => void,
                      assets: AssetRegistry) {
  const root = element('editor-panel')
  const list = element('entity-list')
  const inspector = element('inspector')
  const errors = element('editor-errors')
  const status = element('editor-status')
  const name = element<HTMLInputElement>('meta-name')
  const file = element<HTMLInputElement>('file-import')
  const packButton = element<HTMLButtonElement>('btn-export-pack')
  const diffFile = element<HTMLInputElement>('diff-file')
  const diffResult = element('diff-result')
  const field = (key: string) =>
    inspector.querySelector<HTMLInputElement | HTMLSelectElement>('[data-field="' + key + '"]')!
  const current = () => store.getSnapshot().entities.find(e => e.id === selected())
  const vectors = ['position', 'rotationDegrees', 'scale', 'color'] as const
  let exportingPack = false
  let diffRevision: number | undefined
  let diskSequence = 0

  function showErrors(items: WorldError[]) {
    errors.hidden = !items.length
    errors.textContent = items.map(e => e.path + ': ' + e.message).join('\n')
    if (items.length) console.error(items)
  }
  const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)
  const safeName = () => store.getSnapshot().meta.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 75) || 'world'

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
    if (diffRevision !== undefined && diffRevision !== store.getRevision()) {
      diffRevision = undefined
      diffResult.hidden = false
      diffResult.textContent = '当前世界已变化，请重新对比。'
    }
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

  function download(blob: Blob, filename: string) {
    const link = document.createElement('a')
    link.download = filename
    link.href = URL.createObjectURL(blob)
    link.click()
    // 下载确认可能一直挂起，保留 URL 到浏览器卸载文档时自动释放。
  }
  function afterLoad() {
    status.textContent = ''
    select()
    reset()
    assets.clear()
  }
  element('btn-export').onclick = () => {
    status.textContent = ''
    download(new Blob([store.serialize()], { type: 'application/json' }), safeName() + '.world.json')
    store.markSaved()
    showErrors([])
    refresh()
  }
  element('btn-import').onclick = () => file.click()
  file.onchange = async () => {
    const source = file.files?.[0]
    file.value = ''
    if (source) await importFile(source)
  }

  async function importFile(source: File) {
    status.textContent = ''
    try {
      const result = await readWorldFile(new Uint8Array(await source.arrayBuffer()))
      if (!result.ok) return showErrors(result.errors)
      const loaded = store.load(result.file.worldText)
      if (!loaded.ok) return showErrors(loaded.errors)
      afterLoad()
      if (result.file.kind === 'pack') {
        try { assets.adopt(result.file.assets) }
        catch (error) {
          return showErrors([{ code: 'SEMANTIC_ERROR', path: '$',
            message: '世界已载入，但无法启用世界包纹理：' + errorText(error) }])
        }
        status.textContent = `已导入世界包 ${source.name}：${result.file.world.entities.length} 个实体、${result.file.assets.size} 个纹理`
      } else {
        status.textContent = `已导入世界 ${source.name}`
      }
      showErrors([])
    } catch {
      showErrors([{ code: 'PARSE_ERROR', path: '$', message: '无法读取导入文件' }])
    }
  }

  element('btn-export-pack').onclick = async () => {
    if (exportingPack) return
    exportingPack = true
    packButton.disabled = true
    status.textContent = '正在收集纹理并打包…'
    try {
      const revision = store.getRevision()
      const snapshot = store.getSnapshot()
      const collected = await collectWorldAssets(snapshot, assets.resolve)
      if (!collected.ok) { status.textContent = ''; return showErrors(collected.errors) }
      const built = await buildWorldPack(store.serialize(), collected.assets)
      if (!built.ok) { status.textContent = ''; return showErrors(built.errors) }
      if (store.getRevision() !== revision) {
        status.textContent = ''
        return showErrors([{ code: 'SEMANTIC_ERROR', path: '$',
          message: '导出期间世界已变化，请重新导出世界包' }])
      }
      const copy = new Uint8Array(built.bytes.byteLength)
      copy.set(built.bytes)
      const filename = safeName() + '.worldpack'
      download(new Blob([copy.buffer], { type: 'application/zip' }), filename)
      store.markSaved()
      showErrors([])
      refresh()
      status.textContent = `已导出世界包 ${filename}（${built.bytes.byteLength} 字节，${collected.assets.size} 个纹理）`
    } catch (error) {
      status.textContent = ''
      showErrors([{ code: 'SEMANTIC_ERROR', path: '$', message: '导出世界包失败：' + errorText(error) }])
    } finally {
      exportingPack = false
      packButton.disabled = false
    }
  }

  function compareWorld(before: Readonly<World>, label: string) {
    const diff = diffWorlds(before, store.getSnapshot())
    diffResult.hidden = false
    diffResult.textContent = `对比：${label} → 当前世界\n\n` + formatWorldDiff(diff)
    diffRevision = store.getRevision()
    showErrors([])
  }
  function discardDiff() {
    diffResult.hidden = true
    diffResult.textContent = ''
    diffRevision = undefined
  }
  async function compareBytes(data: Uint8Array, label: string) {
    try {
      const result = await readWorldFile(data)
      if (!result.ok) { discardDiff(); return showErrors(result.errors) }
      compareWorld(result.file.world, label)
    } catch {
      discardDiff()
      showErrors([{ code: 'PARSE_ERROR', path: '$', message: '无法读取对比文件' }])
    }
  }
  element('btn-diff-file').onclick = () => diffFile.click()
  diffFile.onchange = async () => {
    const source = diffFile.files?.[0]
    diffFile.value = ''
    if (!source) return
    try { await compareBytes(new Uint8Array(await source.arrayBuffer()), source.name) }
    catch {
      discardDiff()
      showErrors([{ code: 'PARSE_ERROR', path: '$', message: '无法读取对比文件' }])
    }
  }
  element('btn-diff-disk').onclick = async () => {
    try {
      const parsed = parseWorld(await readWorld(diskSequence++))
      if (!parsed.ok) { discardDiff(); return showErrors(parsed.errors) }
      compareWorld(parsed.world, '磁盘版本')
    } catch (error) {
      discardDiff()
      showErrors([{ code: 'PARSE_ERROR', path: '$', message: '读取磁盘世界失败：' + errorText(error) }])
    }
  }
  aiPanel(store, afterLoad)
  return { refresh, selection, showErrors }
}
