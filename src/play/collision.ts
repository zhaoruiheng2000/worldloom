import type { Entity } from '../world/types'
import { entityBounds, type AABB } from '../engine/bounds'

export type { AABB } from '../engine/bounds'
export { entityBounds }

export function makeSolids(entities: readonly Entity[]): AABB[] {
  return entities.map(entityBounds)
}
