import type { Entity, Vec } from '../world/types'
import { model, transform } from './math'

export type AABB = { min: Vec; max: Vec }

// World-space AABB approximation shared by shadows, play collision and picking:
// every primitive is its unit box transformed by the entity model matrix;
// planes get a 1 mm thickness.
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

export function worldBounds(entities: readonly Entity[]): AABB | undefined {
  let bounds: AABB | undefined
  for (const entity of entities) {
    const next = entityBounds(entity)
    if (!bounds) bounds = next
    else for (let i = 0; i < 3; i++) {
      bounds.min[i] = Math.min(bounds.min[i], next.min[i])
      bounds.max[i] = Math.max(bounds.max[i], next.max[i])
    }
  }
  return bounds
}

export function boundingSphere(bounds: AABB): { center: Vec; radius: number } {
  const center: Vec = [0, 0, 0]
  const half: Vec = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    center[i] = (bounds.min[i] + bounds.max[i]) / 2
    half[i] = (bounds.max[i] - bounds.min[i]) / 2
  }
  return { center, radius: Math.hypot(half[0], half[1], half[2]) }
}
