import type { Entity, Vec } from '../world/types'
import { entityBounds, type AABB } from './collision'

export function distanceToAABB(point: Vec, box: AABB): number {
  let sum = 0
  for (let i = 0; i < 3; i++) {
    const d = point[i] < box.min[i] ? box.min[i] - point[i]
      : point[i] > box.max[i] ? point[i] - box.max[i] : 0
    sum += d * d
  }
  return Math.sqrt(sum)
}

export function nearestInteraction(
  entities: readonly Entity[], bodyCenter: Vec,
): { entity: Entity, distance: number } | undefined {
  let best: { entity: Entity, distance: number } | undefined
  for (const entity of entities) {
    if (!entity.interaction) continue
    const distance = distanceToAABB(bodyCenter, entityBounds(entity))
    if (distance <= entity.interaction.range && (!best || distance < best.distance)) {
      best = { entity, distance }
    }
  }
  return best
}
