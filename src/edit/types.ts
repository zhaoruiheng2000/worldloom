import type { World, WorldError, Vec, Interaction } from '../world/types'

export type Material = World['entities'][number]['material']
export type EntityInit = {
  id?: string
  name?: string
  primitive: 'box' | 'plane' | 'cylinder'
  position?: Vec
  rotationDegrees?: Vec
  scale?: Vec
  color: Vec
  material?: { pattern?: Material['pattern']; patternScale?: number }
}

export type WorldCommand =
  | { type: 'entity.add'; entity: EntityInit }
  | { type: 'entity.remove'; id: string }
  | { type: 'entity.setTransform'; id: string; position?: Vec; rotationDegrees?: Vec; scale?: Vec }
  | { type: 'entity.setColor'; id: string; color: Vec }
  | { type: 'entity.setMaterial'; id: string; material: Material }
  | { type: 'entity.setName'; id: string; name: string | null }
  | { type: 'entity.setInteraction'; id: string; interaction: Interaction | null }
  | { type: 'meta.setName'; name: string }

export type Outcome =
  | { ok: true; revision: number }
  | { ok: false; errors: WorldError[]; revision: number }

export type BatchOutcome =
  | { ok: true; revision: number; applied: number }
  | { ok: false; errors: WorldError[]; failedIndex: number; revision: number }

export type BatchPreview =
  | { ok: true; world: Readonly<World>; applied: number }
  | { ok: false; errors: WorldError[]; failedIndex: number }

export interface WorldStore {
  getSnapshot(): Readonly<World>
  getRevision(): number
  subscribe(listener: (world: Readonly<World>, revision: number) => void): () => void
  dispatch(command: WorldCommand): Outcome
  dispatchBatch(commands: WorldCommand[]): BatchOutcome
  previewBatch(commands: WorldCommand[]): BatchPreview
  undo(): boolean
  redo(): boolean
  canUndo(): boolean
  canRedo(): boolean
  isDirty(): boolean
  markSaved(): void
  serialize(): string
  load(text: string): Outcome
}
