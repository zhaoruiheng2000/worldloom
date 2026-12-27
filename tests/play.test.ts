import { expect, test } from 'vitest'
import {
  PLAYER, createPlayer, makeSolids, stepPlayer,
  type AABB, type PlayerInput, type PlayerState,
} from '../src/play/player'
import type { Entity, Vec } from '../src/world/types'
import { validate } from '../src/world/validate'
import source from '../worlds/tower-floor-01.world.json'

function validateWorldFixture() {
  const result = validate(source)
  if (!result.ok) throw Error(JSON.stringify(result.errors))
  return result.world
}

function box(id: string, position: Vec, scale: Vec, rotationDegrees: Vec = [0,0,0]): Entity {
  return { id, primitive: 'box', position, rotationDegrees, scale,
    color: [1,1,1], material: { pattern: 'none', patternScale: 1 } }
}
const idle: PlayerInput = { forward:false, back:false, left:false, right:false, jump:false, sprint:false }
const input = (o: Partial<PlayerInput> = {}): PlayerInput => ({ ...idle, ...o })
const ground = box('ground', [0, -0.5, 0], [40, 1, 40])      // top at y = 0
const floorSolids = makeSolids([ground])

function settled(at: Vec = [0,0,0], solids: AABB[] = floorSolids): PlayerState {
  const state: PlayerState = { position: [...at], velocity: [0,0,0], grounded: true, jumpHeld: false }
  stepPlayer(state, 0, idle, 0.02, solids, at)
  return state
}

test('solids match world-space boxes, rotation and thin planes', () => {
  const [b] = makeSolids([box('b', [1,2,3], [4,2,1], [0,90,0])])
  expect(b.min[0]).toBeCloseTo(0.5)
  expect(b.max[0]).toBeCloseTo(1.5)
  expect(b.min[2]).toBeCloseTo(1)
  expect(b.max[2]).toBeCloseTo(5)
  const plane: Entity = { id: 'p', primitive: 'plane', position: [0,0,0], rotationDegrees: [0,0,0],
    scale: [10,1,10], color: [1,1,1], material: { pattern: 'none', patternScale: 1 } }
  const [p] = makeSolids([plane])
  expect(p.max[1] - p.min[1]).toBeCloseTo(0.001)
  expect(p.max[0]).toBeCloseTo(5)
})

test('falls under gravity and lands on the floor', () => {
  const spawn: Vec = [0, 5, 0]
  const state = { position: [...spawn] as Vec, velocity: [0,0,0] as Vec, grounded: false, jumpHeld: false }
  for (let i = 0; i < 200; i++) stepPlayer(state, 0, idle, 0.02, floorSolids, spawn)
  expect(state.position[1]).toBeCloseTo(0, 5)
  expect(state.grounded).toBe(true)
  expect(state.velocity[1]).toBe(0)
})

test('walking and sprinting use the documented speeds and normalize diagonals', () => {
  const walk = settled()
  for (let i = 0; i < 50; i++) stepPlayer(walk, 0, input({ right: true }), 0.02, floorSolids, [0,0,0])
  expect(walk.position[0]).toBeCloseTo(4.5, 5)
  const run = settled()
  for (let i = 0; i < 50; i++) stepPlayer(run, 0, input({ right: true, sprint: true }), 0.02, floorSolids, [0,0,0])
  expect(run.position[0]).toBeCloseTo(7.5, 5)
  const diag = settled()
  for (let i = 0; i < 50; i++) stepPlayer(diag, 0, input({ right: true, forward: true }), 0.02, floorSolids, [0,0,0])
  expect(Math.hypot(diag.position[0], diag.position[2])).toBeCloseTo(4.5, 4)
  expect(diag.position[2]).toBeLessThan(0)
})

test('yaw rotates the movement basis', () => {
  const state = settled()
  for (let i = 0; i < 25; i++) stepPlayer(state, Math.PI / 2, input({ forward: true }), 0.02, floorSolids, [0,0,0])
  expect(state.position[0]).toBeCloseTo(2.25, 4) // yaw 90deg: forward is +X
  expect(state.position[2]).toBeCloseTo(0, 4)
})

test('walls block and diagonal movement slides along them', () => {
  const wall = box('wall', [2, 1.5, 0], [1, 3, 20]) // min x = 1.5
  const solids = makeSolids([ground, wall])
  const straight = settled([0,0,0], solids)
  for (let i = 0; i < 120; i++) stepPlayer(straight, 0, input({ right: true }), 0.02, solids, [0,0,0])
  expect(straight.position[0]).toBeLessThanOrEqual(1.15 + 1e-6)
  expect(straight.position[0]).toBeGreaterThan(1.14)
  const slide = settled([0,0,0], solids)
  for (let i = 0; i < 80; i++) stepPlayer(slide, 0, input({ right: true, forward: true }), 0.02, solids, [0,0,0])
  expect(slide.position[0]).toBeLessThanOrEqual(1.15 + 1e-6)
  expect(slide.position[2]).toBeLessThan(-1) // kept sliding toward -Z
  expect(slide.position[1]).toBeCloseTo(0, 5)
})

test('jump rises, lands, does not auto-repeat while held, and repeats after release', () => {
  const state = settled()
  stepPlayer(state, 0, input({ jump: true }), 0.02, floorSolids, [0,0,0])
  expect(state.grounded).toBe(false)
  let peak = state.position[1]
  let landed = false
  for (let i = 0; i < 200 && !landed; i++) {
    stepPlayer(state, 0, input({ jump: true }), 0.02, floorSolids, [0,0,0])
    peak = Math.max(peak, state.position[1])
    landed = state.grounded
  }
  expect(landed).toBe(true)
  expect(peak).toBeGreaterThan(0.9)
  expect(peak).toBeLessThan(1.3)
  const y = state.position[1]
  for (let i = 0; i < 10; i++) stepPlayer(state, 0, input({ jump: true }), 0.02, floorSolids, [0,0,0])
  expect(state.grounded).toBe(true)
  expect(state.position[1]).toBeCloseTo(y, 5)
  stepPlayer(state, 0, input({ jump: false }), 0.02, floorSolids, [0,0,0])
  stepPlayer(state, 0, input({ jump: true }), 0.02, floorSolids, [0,0,0])
  expect(state.grounded).toBe(false)
  expect(state.velocity[1]).toBeGreaterThan(0)
})

test('step-up climbs 0.22m stairs but never a tall wall', () => {
  const stair = box('stair', [3, 0.11, 0], [4, 0.22, 2])  // top 0.22, x 1..5
  const tower = box('tower', [5.5, 1, 0], [1, 2, 2])     // min x 5, top 2
  const solids = makeSolids([ground, stair, tower])
  const state = settled([0,0,0], solids)
  for (let i = 0; i < 120; i++) stepPlayer(state, 0, input({ right: true }), 0.02, solids, [0,0,0])
  expect(state.position[1]).toBeCloseTo(0.22, 5)
  expect(state.position[0]).toBeGreaterThan(4.4)
  expect(state.position[0]).toBeLessThanOrEqual(4.65 + 1e-6)
})

test('a tall wall without a ledge cannot be stepped up', () => {
  const wall = box('wall', [2, 1, 0], [1, 2, 2]) // x 1.5..2.5, top 2
  const solids = makeSolids([ground, wall])
  const state = settled([0,0,0], solids)
  for (let i = 0; i < 120; i++) stepPlayer(state, 0, input({ right: true }), 0.02, solids, [0,0,0])
  expect(state.position[1]).toBeCloseTo(0, 5)
  expect(state.position[0]).toBeLessThanOrEqual(1.15 + 1e-6)
  expect(state.position[0]).toBeGreaterThan(1.14)
})

test('falling below killY respawns at spawn with zero velocity', () => {
  const spawn: Vec = [5, 10, 0]
  const state: PlayerState = { position: [5, 0, 0], velocity: [0,0,0], grounded: false, jumpHeld: false }
  let respawned = false
  for (let i = 0; i < 300 && !respawned; i++) {
    respawned = stepPlayer(state, 0, idle, 0.02, [], spawn).respawned
  }
  expect(respawned).toBe(true)
  expect(state.position).toEqual(spawn)
  expect(state.velocity).toEqual([0,0,0])
})

test('dt is clamped, dt=0 is a no-op and the simulation is deterministic', () => {
  const a = settled(), b = settled(), c = settled()
  stepPlayer(a, 0.3, input({ forward: true, jump: true }), 100, floorSolids, [0,0,0])
  stepPlayer(b, 0.3, input({ forward: true, jump: true }), 0.1, floorSolids, [0,0,0])
  expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  const before = JSON.stringify(c)
  stepPlayer(c, 0, idle, 0, floorSolids, [0,0,0])
  expect(JSON.stringify(c)).toBe(before)
  const d = settled()
  for (let i = 0; i < 100; i++) stepPlayer(d, 0.4, input({ forward: true, right: true }), 0.02, floorSolids, [0,0,0])
  const e = settled()
  for (let i = 0; i < 100; i++) stepPlayer(e, 0.4, input({ forward: true, right: true }), 0.02, floorSolids, [0,0,0])
  expect(JSON.stringify(d)).toBe(JSON.stringify(e))
  expect(Number.isFinite(d.position[0]) && Number.isFinite(d.position[1]) && Number.isFinite(d.position[2])).toBe(true)
  expect(PLAYER.eyeHeight).toBe(1.65)
})

test('createPlayer starts at camera eye minus eye height on foot', () => {
  const player = createPlayer({ position: [3, 4.65, 7], target: [0, 0, 0], fovDegrees: 60, near: .1, far: 100 })
  expect(player.position[0]).toBeCloseTo(3, 6)
  expect(player.position[1]).toBeCloseTo(3, 6)
  expect(player.position[2]).toBeCloseTo(7, 6)
  expect(player.velocity).toEqual([0,0,0])
})

test('default-world fly camera beyond the edge spawns on the walkable floor, not in the void', () => {
  const world = validateWorldFixture()
  const solids = makeSolids(world.entities)
  const player = createPlayer(world.camera, solids)
  expect(player.grounded).toBe(true)
  expect(player.position[2]).toBeLessThan(11.5)
  expect(player.position[1]).toBeGreaterThanOrEqual(0)
  expect(player.position[1]).toBeLessThan(0.05)
  const state = player
  for (let i = 0; i < 120; i++) {
    const r = stepPlayer(state, -0.15, idle, 0.02, solids, player.position)
    expect(r.respawned).toBe(false)
  }
  expect(state.grounded).toBe(true)
  expect(state.position[1]).toBeGreaterThanOrEqual(0)
})
