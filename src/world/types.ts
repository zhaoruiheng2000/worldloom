export type Vec = [number, number, number]
export type Interaction = { prompt: string, range: number, color: Vec }
export type Material = { pattern: 'none' | 'grid' | 'checker', patternScale: number, texture?: string }
export type Entity = {
  id: string
  name?: string
  primitive: 'box' | 'plane' | 'cylinder'
  position: Vec
  rotationDegrees: Vec
  scale: Vec
  color: Vec
  material: Material
  interaction?: Interaction
}
type Light = { color: Vec, intensity: number }
export type World = {
  schemaVersion: 0
  meta: { name: string, author?: string, description?: string }
  sky: { topColor: Vec, bottomColor: Vec }
  lighting: { ambient: Light, sun: Light & { direction: Vec } }
  fog?: { color: Vec, density: number }
  camera: { position: Vec, target: Vec, near: number, far: number, fovDegrees: number }
  entities: Entity[]
}
export type WorldError = {
  code: 'PARSE_ERROR' | 'SCHEMA_ERROR' | 'SEMANTIC_ERROR'
  path: string
  message: string
}
export type Result = { ok: true, world: World } | { ok: false, errors: WorldError[] }
