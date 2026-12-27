import { parseWorld } from '../world/load'
import type { World, Result } from '../world/types'
import { apply } from './commands'
import type { WorldStore, WorldCommand, BatchPreview } from './types'
export type { Material, EntityInit, WorldCommand, Outcome, WorldStore, BatchOutcome, BatchPreview } from './types'

function freeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') freeze(child)
  }
  return Object.freeze(value)
}

export function createWorldStore(initial: World): WorldStore {
  let current = freeze(structuredClone(initial))
  let revision = 0
  const undo: World[] = []
  const redo: World[] = []
  const listeners = new Set<Parameters<WorldStore['subscribe']>[0]>()
  const serialize = () => JSON.stringify(current, null, 2) + '\n'
  let saved = serialize()

  function publish() {
    const snapshot = current
    const version = ++revision
    for (const listener of [...listeners]) {
      try { listener(snapshot, version) }
      catch (error) { console.error('世界订阅回调失败', error) }
    }
    return { ok: true as const, revision: version }
  }

  function commit(next: World, reset: boolean) {
    if (reset) undo.length = 0
    else {
      undo.push(current)
      if (undo.length > 100) undo.shift()
    }
    redo.length = 0
    current = next
    if (reset) saved = serialize()
    return publish()
  }

  function finish(result: Result, reset: boolean) {
    return result.ok ? commit(freeze(result.world), reset) : { ...result, revision }
  }

  function previewBatch(commands: WorldCommand[]): BatchPreview {
    let failedIndex = -1
    let candidate = current
    try {
      if (!Array.isArray(commands) || !commands.length || commands.length > 200)
        return { ok: false, failedIndex, errors: [
          { code: 'SEMANTIC_ERROR', path: '$', message: '命令必须是含 1 至 200 项的数组' },
        ] }
      for (failedIndex = 0; failedIndex < commands.length; failedIndex++) {
        const result = apply(candidate, commands[failedIndex])
        if (!result.ok) return { ...result, failedIndex }
        candidate = result.world
      }
      return { ok: true, world: freeze(candidate), applied: commands.length }
    } catch {
      return { ok: false, failedIndex, errors: [
        { code: 'SEMANTIC_ERROR', path: '$', message: '无法读取命令数据' },
      ] }
    }
  }

  function restore(from: World[], to: World[]) {
    const previous = from.pop()
    if (!previous) return false
    to.push(current)
    current = previous
    publish()
    return true
  }

  return {
    getSnapshot: () => current,
    getRevision: () => revision,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    dispatch: command => finish(apply(current, command), false),
    previewBatch,
    dispatchBatch(commands) {
      const result = previewBatch(commands)
      if (!result.ok) return { ...result, revision }
      return { ...commit(result.world, false), applied: result.applied }
    },
    load: text => finish(parseWorld(text), true),
    undo: () => restore(undo, redo),
    redo: () => restore(redo, undo),
    canUndo: () => undo.length > 0,
    canRedo: () => redo.length > 0,
    isDirty: () => serialize() !== saved,
    markSaved() { saved = serialize() },
    serialize,
  }
}
