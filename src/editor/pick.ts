import { lookAt, model, normalize, rad, sub, transform } from '../engine/math'
import type { Entity, Vec, World } from '../world/types'

type View = World['camera']
type Ray = { origin: Vec, direction: Vec }
type Bounds = { min: Vec, max: Vec }

export function screenRay(view: View, x: number, y: number, width: number, height: number): Ray {
  // Reuse the renderer's right/up/back basis, including vertical views.
  const basis = lookAt(view.position, view.target)
  const unit = Math.tan(rad(view.fovDegrees) / 2) / height
  const dx = (2 * x - width) * unit
  const dy = (height - 2 * y) * unit
  const direction = [0, 4, 8].map(i => dx * basis[i] + dy * basis[i+1] - basis[i+2]) as Vec
  return { origin: view.position, direction: normalize(direction) }
}

export function bounds(entity: Entity): Bounds {
  const matrix = model(entity.position, entity.rotationDegrees, entity.scale)
  const h = entity.primitive === 'plane' ? 0.0005 : 0.5
  const min: Vec = [Infinity, Infinity, Infinity]
  const max: Vec = [-Infinity, -Infinity, -Infinity]
  for (const x of [-.5, .5]) for (const y of [-h, h]) for (const z of [-.5, .5]) {
    transform(matrix, [x, y, z]).forEach((v, i) => {
      min[i] = Math.min(min[i], v)
      max[i] = Math.max(max[i], v)
    })
  }
  return { min, max }
}

function distance({ origin, direction }: Ray, { min, max }: Bounds) {
  let enter = -Infinity, exit = Infinity
  for (let i = 0; i < 3; i++) {
    const d = direction[i], o = origin[i]
    if (d === 0) {
      if (o < min[i] || o > max[i]) return Infinity
      continue
    }
    const a = (min[i] - o) / d, b = (max[i] - o) / d
    enter = Math.max(enter, Math.min(a, b))
    exit = Math.min(exit, Math.max(a, b))
    if (enter > exit || exit <= 0) return Infinity
  }
  return enter > 0 ? enter : exit
}

export function pick(ray: Ray, entities: readonly Entity[]) {
  let nearest = Infinity
  let id: string | undefined
  for (const entity of entities) {
    const t = distance(ray, bounds(entity))
    if (t < nearest) {
      nearest = t
      id = entity.id
    }
  }
  return id
}

export function placement(view: View): Vec {
  const forward = normalize(sub(view.target, view.position))
  return view.position.map((v, i) => Math.max(-10000, Math.min(10000, v + 3 * forward[i]))) as Vec
}
