import type { Entity, Vec } from '../world/types'
import { model, transform } from '../engine/math'

export type AABB = { min: Vec; max: Vec }

// Same world-space approximation as editor picking: every primitive is its unit
// box transformed by the entity model matrix; planes get a 1 mm thickness.
export function entityBounds(entity: Entity): AABB {
  const matrix = model(entity.position, entity.rotationDegrees, entity.scale)
  const half = entity.primitive === 'plane' ? 0.0005 : 0.5
  const min: Vec = [Infinity, Infinity, Infinity]
  const max: Vec = [-Infinity, -Infinity, -Infinity]
  for (const x of [-0.5, 0.5]) for (const y of [-half, half]) for (const z of [-0.5, 0.5]) {
    transform(matrix, [x, y, z]).forEach((value, i) => {
      min[i] = Math.min(min[i], value)
      max[i] = Math.max(max[i], value)
    })
  }
  return { min, max }
}

export function makeSolids(entities: readonly Entity[]): AABB[] {
  return entities.map(entityBounds)
}
