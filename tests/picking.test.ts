import { expect, test } from 'vitest'
import { bounds, pick, placement, screenRay } from '../src/editor/pick'
import type { Entity, World } from '../src/world/types'

const view: World['camera'] = {
  position: [0,0,5], target: [0,0,0], fovDegrees: 90, near: .1, far: 100
}
const box: Entity = {
  id: 'box', primitive: 'box', scale: [1,1,1], position: [0,0,0], rotationDegrees: [0,0,0],
  color: [1,1,1], material: { pattern: 'none', patternScale: 1 }
}
const center = screenRay(view, 400, 200, 800, 400)
test('center hits forward', () => expect(pick(center, [box])).toBe('box'))
test('CSS coordinates respect aspect and inverted y', () => {
  const ray = screenRay(view, 600, 100, 800, 400)
  expect(pick(ray, [box])).toBeUndefined()
  expect(pick(ray, [{ ...box, position: [5,2.5,0] }])).toBe('box')
})
test('parallel outside slab and behind camera miss', () => {
  expect(pick(center, [{ ...box, position: [1,0,0] }, { ...box, position: [0,0,6] }])).toBeUndefined()
})
test('nearest wins', () => {
  expect(pick(center, [box, { ...box, id: 'near', primitive: 'cylinder', position: [0,0,2] }])).toBe('near')
})
test('inside uses positive exit', () => {
  expect(pick(center, [box, { ...box, id: 'inside', position: view.position }])).toBe('inside')
})
test('stable ties', () => expect(pick(center, [box, { ...box, id: 'a' }])).toBe('box'))
test('rotation changes world bounds', () => {
  const b = bounds({ ...box, scale: [4,2,1], rotationDegrees: [0,90,0] })
  expect(b.min[0]).toBeCloseTo(-.5)
  expect(b.max[2]).toBeCloseTo(2)
})
test('vertical view hits plane', () => {
  const ray = screenRay({ ...view, position: [0,5,0] }, 1,1,2,2)
  expect(pick(ray, [{ ...box, primitive: 'plane' }])).toBe('box')
})
test('placement uses normalized direction', () => expect(placement(view)).toEqual([0,0,2]))
test('placement clamps both limits', () => {
  expect(placement({ ...view, position: [9999,-9999,0], target: [10000,-10000,0] })).toEqual([10000,-10000,0])
})
