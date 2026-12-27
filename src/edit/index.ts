import { parseWorld } from '../world/load'
import type { World, Result } from '../world/types'
import { apply } from './commands'
import type { WorldStore, Outcome } from './types'
export type { Material, EntityInit, WorldCommand, Outcome, WorldStore } from './types'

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

  function publish(): Outcome {
    const snapshot = current
    const version = ++revision
    for (const listener of [...listeners]) {
      try { listener(snapshot, version) }
      catch (error) { console.error('世界订阅回调失败', error) }
    }
    return { ok: true, revision: version }
  }

  function commit(result: Result, reset: boolean): Outcome {
    if (!result.ok) return { ...result, revision }
    const next = freeze(result.world)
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
    dispatch: command => commit(apply(current, command), false),
    load: text => commit(parseWorld(text), true),
    undo: () => restore(undo, redo),
    redo: () => restore(redo, undo),
    canUndo: () => undo.length > 0,
    canRedo: () => redo.length > 0,
    isDirty: () => serialize() !== saved,
    markSaved() { saved = serialize() },
    serialize,
  }
}
