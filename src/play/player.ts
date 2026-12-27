import type { World, Vec } from '../world/types'
import type { AABB } from './collision'

export { makeSolids } from './collision'
export type { AABB } from './collision'

export const PLAYER = {
  radius: 0.35,
  height: 1.8,
  eyeHeight: 1.65,
  stepHeight: 0.35,
  walkSpeed: 4.5,
  sprintSpeed: 7.5,
  jumpSpeed: 7,
  gravity: 22,
  maxFallSpeed: 40,
  killY: -30,
} as const

export type PlayerState = {
  position: Vec        // feet, centre of the 0.7 m square footprint
  velocity: Vec
  grounded: boolean
  jumpHeld: boolean
}

export type PlayerInput = {
  forward: boolean
  back: boolean
  left: boolean
  right: boolean
  jump: boolean
  sprint: boolean
}

const EPS = 1e-5
const MAX_SLIDE = 0.2
const SUBSTEP = 0.02

function highestTop(x: number, z: number, maxTop: number, solids: readonly AABB[]): number | undefined {
  let top: number | undefined
  for (const solid of solids) {
    const xz = x - PLAYER.radius < solid.max[0] - EPS && x + PLAYER.radius > solid.min[0] + EPS
      && z - PLAYER.radius < solid.max[2] - EPS && z + PLAYER.radius > solid.min[2] + EPS
    if (xz && solid.max[1] <= maxTop + 1e-3) top = Math.max(top ?? -Infinity, solid.max[1])
  }
  return top
}

// A fly camera may float beyond a platform edge. Walk forward along its
// horizontal view direction until a support top is found under the player's
// footprint, then stand on that top. Falls back to the raw camera foot point.
export function createPlayer(camera: World['camera'], solids: readonly AABB[] = []): PlayerState {
  const rawY = camera.position[1] - PLAYER.eyeHeight
  let position: Vec = [camera.position[0], rawY, camera.position[2]]
  let grounded = false
  if (solids.length) {
    const dx = camera.target[0] - camera.position[0]
    const dz = camera.target[2] - camera.position[2]
    const length = Math.hypot(dx, dz) || 1
    const fx = dx / length, fz = dz / length
    for (const distance of [0, 0.75, 1.5, 2.5, 3.5, 5, 7, 10]) {
      const x = camera.position[0] + fx * distance
      const z = camera.position[2] + fz * distance
      const top = highestTop(x, z, rawY + 0.5, solids)
      if (top !== undefined) {
        position = [x, top, z]
        grounded = true
        break
      }
    }
  }
  return { position, velocity: [0, 0, 0], grounded, jumpHeld: false }
}

export function respawnPlayer(state: PlayerState, spawn: Vec) {
  state.position = [spawn[0], spawn[1], spawn[2]]
  state.velocity = [0, 0, 0]
  state.grounded = false
  state.jumpHeld = false
}

function playerBox(p: Vec): AABB {
  return {
    min: [p[0] - PLAYER.radius, p[1], p[2] - PLAYER.radius],
    max: [p[0] + PLAYER.radius, p[1] + PLAYER.height, p[2] + PLAYER.radius],
  }
}

function overlaps(a: AABB, b: AABB): boolean {
  return a.min[0] < b.max[0] - EPS && a.max[0] > b.min[0] + EPS
    && a.min[1] < b.max[1] - EPS && a.max[1] > b.min[1] + EPS
    && a.min[2] < b.max[2] - EPS && a.max[2] > b.min[2] + EPS
}

// Move along one axis in small slides and push out of anything hit. Horizontal
// axes use the player's radius; Y uses the full body box. Returns true if
// movement was stopped by a solid.
function moveAxis(pos: Vec, axis: 0 | 1 | 2, delta: number, solids: readonly AABB[]): boolean {
  if (!delta) return false
  let remaining = delta
  while (Math.abs(remaining) > 1e-9) {
    const step = Math.sign(remaining) * Math.min(Math.abs(remaining), MAX_SLIDE)
    remaining -= step
    pos[axis] += step
    let blocked = false
    for (let pass = 0; pass < 8; pass++) {
      const box = playerBox(pos)
      let found: AABB | undefined
      for (const solid of solids) {
        if (overlaps(box, solid)) { found = solid; break }
      }
      if (!found) break
      blocked = true
      if (axis === 1) {
        pos[1] = step > 0 ? found.min[1] - PLAYER.height : found.max[1]
      } else {
        pos[axis] = step > 0
          ? found.min[axis] - PLAYER.radius
          : found.max[axis] + PLAYER.radius
      }
    }
    if (blocked) return true
  }
  return false
}

function supportTop(x: number, z: number, fromY: number, toY: number, solids: readonly AABB[]): number | undefined {
  let top: number | undefined
  for (const solid of solids) {
    const xz = x - PLAYER.radius < solid.max[0] - EPS && x + PLAYER.radius > solid.min[0] + EPS
      && z - PLAYER.radius < solid.max[2] - EPS && z + PLAYER.radius > solid.min[2] + EPS
    if (!xz) continue
    const y = solid.max[1]
    if (y > fromY + 1e-3 && y <= toY + 1e-3) top = Math.max(top ?? -Infinity, y)
  }
  return top
}

function moveHorizontal(state: PlayerState, dx: number, dz: number, solids: readonly AABB[]) {
  const p = state.position
  const start: Vec = [p[0], p[1], p[2]]
  let blocked = moveAxis(p, 0, dx, solids)
  blocked = moveAxis(p, 2, dz, solids) || blocked
  if (!blocked || !state.grounded) return
  // Step-up only if the raised body can slide and a support top exists within
  // one step of the current feet. This cannot climb tall walls.
  const raised: Vec = [start[0], start[1] + PLAYER.stepHeight, start[2]]
  let raisedBlocked = moveAxis(raised, 0, dx, solids)
  raisedBlocked = moveAxis(raised, 2, dz, solids) || raisedBlocked
  if (raisedBlocked) return
  const top = supportTop(raised[0], raised[2], start[1], start[1] + PLAYER.stepHeight, solids)
  if (top === undefined) return
  p[0] = raised[0]
  p[1] = top
  p[2] = raised[2]
}

function approach(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(target, value + maxDelta)
  if (value > target) return Math.max(target, value - maxDelta)
  return target
}

// Advance one frame of first-person physics. yaw is the camera yaw in radians
// (0 looks toward -Z). The same input sequence + dt always yields the same
// state. dt is clamped to 0..0.1 s and integrated in <=20 ms substeps.
export function stepPlayer(
  state: PlayerState, yaw: number, input: PlayerInput, dt: number,
  solids: readonly AABB[], spawn: Vec,
): { respawned: boolean } {
  dt = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), 0.1)
  if (dt === 0) {
    state.jumpHeld = input.jump
    return { respawned: false }
  }
  if (input.jump && !state.jumpHeld && state.grounded) {
    state.velocity[1] = PLAYER.jumpSpeed
    state.grounded = false
  }
  state.jumpHeld = input.jump

  let forward = Number(input.forward) - Number(input.back)
  let right = Number(input.right) - Number(input.left)
  if (forward || right) {
    const length = Math.hypot(forward, right)
    forward /= length
    right /= length
  }
  const sin = Math.sin(yaw), cos = Math.cos(yaw)
  const wishX = forward * sin + right * cos
  const wishZ = -forward * cos + right * sin
  const speed = input.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed

  const steps = Math.max(1, Math.ceil(dt / SUBSTEP))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    if (state.grounded) {
      state.velocity[0] = wishX * speed
      state.velocity[2] = wishZ * speed
    } else {
      const airAccel = 18 * h
      state.velocity[0] = approach(state.velocity[0], wishX * speed, airAccel)
      state.velocity[2] = approach(state.velocity[2], wishZ * speed, airAccel)
    }
    state.velocity[1] = Math.max(-PLAYER.maxFallSpeed, state.velocity[1] - PLAYER.gravity * h)

    moveHorizontal(state, state.velocity[0] * h, state.velocity[2] * h, solids)
    state.grounded = false
    const fall = state.velocity[1]
    if (moveAxis(state.position, 1, fall * h, solids)) {
      if (fall <= 0) state.grounded = true
      state.velocity[1] = 0
    }
    if (state.position[1] < PLAYER.killY) {
      respawnPlayer(state, spawn)
      return { respawned: true }
    }
  }
  return { respawned: false }
}
