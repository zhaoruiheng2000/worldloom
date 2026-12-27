import type { World, Result } from '../world/types'
import { validate, failure } from '../world/validate'
import type { WorldCommand } from './types'

function nextId(world: World) {
  const used = new Set(world.entities.map(e => e.id))
  for (let n = 1; ; n++) {
    const id = 'entity-' + String(n).padStart(3, '0')
    if (!used.has(id)) return id
  }
}

function invalid(message: string, path = '$.entities'): Result {
  return { ok: false, errors: [{ code: 'SEMANTIC_ERROR', path, message }] }
}

export function apply(world: World, cmd: WorldCommand): Result {
  const draft = structuredClone(world)
  switch (cmd?.type) {
    case 'meta.setName':
      draft.meta.name = cmd.name
      return validate(draft)
    case 'entity.add': {
      // WorldCore fills all optional fields after checking the candidate.
      const entity = { ...cmd.entity }
      if (entity.id === undefined) entity.id = nextId(draft)
      return validate({ ...draft, entities: [...draft.entities, entity] })
    }
    case 'entity.remove':
    case 'entity.setTransform':
    case 'entity.setColor':
    case 'entity.setMaterial':
    case 'entity.setName':
    case 'entity.setInteraction':
      break
    default:
      return failure('未知命令类型', 'SEMANTIC_ERROR')
  }

  const index = draft.entities.findIndex(e => e.id === cmd.id)
  if (index < 0) return invalid(`找不到实体 "${cmd.id}"`)
  const entity = draft.entities[index]
  switch (cmd.type) {
    case 'entity.remove':
      draft.entities.splice(index, 1)
      break
    case 'entity.setTransform': {
      const fields = ['position', 'rotationDegrees', 'scale'] as const
      if (fields.every(key => cmd[key] === undefined))
        return invalid('变换至少需要一项位置、旋转或缩放')
      for (const key of fields) {
        const value = cmd[key]
        if (value !== undefined) entity[key] = value
      }
      break
    }
    case 'entity.setColor':
      entity.color = cmd.color
      break
    case 'entity.setMaterial':
      for (const key of ['pattern', 'patternScale'] as const) {
        if (cmd.material?.[key] === undefined)
          return invalid('替换材质时必须提供 ' + key, `$.entities[${index}].material.${key}`)
      }
      entity.material = cmd.material
      break
    case 'entity.setName':
      if (cmd.name === null) delete entity.name
      else if (cmd.name === undefined) return invalid('请提供名称或 null')
      else entity.name = cmd.name
      break
    case 'entity.setInteraction':
      if (cmd.interaction === null) delete entity.interaction
      else if (cmd.interaction === undefined) return invalid('请提供 interaction 对象或 null')
      else entity.interaction = cmd.interaction
  }
  return validate(draft)
}
