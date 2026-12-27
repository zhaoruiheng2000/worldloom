import type { Entity } from '../world/types'
import { meshes } from './mesh'

export type DrawRun = { firstVertex: number; count: number; texture?: string }
export type VertexRange = [number, number]

export function vertexRanges(entities: readonly Entity[]): Map<string, VertexRange> {
  const ranges = new Map<string, VertexRange>()
  let start = 0
  for (const entity of entities) {
    const end = start + meshes[entity.primitive].length
    ranges.set(entity.id, [start, end])
    start = end
  }
  return ranges
}

// Merge consecutive entities that bind the same texture (including "no
// texture"). Vertex order is identical to entities order, so selection ranges
// and firstVertex stay in the same global vertex-index space.
export function drawRuns(entities: readonly Entity[]): DrawRun[] {
  const runs: DrawRun[] = []
  let firstVertex = 0
  for (const entity of entities) {
    const count = meshes[entity.primitive].length
    const texture = entity.material.texture
    const last = runs.at(-1)
    if (last && last.texture === texture) last.count += count
    else {
      const run: DrawRun = { firstVertex, count }
      if (texture !== undefined) run.texture = texture
      runs.push(run)
    }
    firstVertex += count
  }
  return runs
}
