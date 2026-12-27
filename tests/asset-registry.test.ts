import { expect, test, vi } from 'vitest'
import { createAssetRegistry } from '../src/app/assets'

function fixture() {
  let counter = 0, attempts = 0, failAt = -1
  const createObjectURL = vi.fn((_blob: Blob) => {
    attempts++
    if (attempts === failAt) throw Error('blob failed')
    return 'blob:' + (++counter)
  })
  const revokeObjectURL = vi.fn()
  return { urlApi: { createObjectURL, revokeObjectURL }, createObjectURL, revokeObjectURL,
    failOnAttempt(value: number) { failAt = value } }
}

test('asset registry prefers package blob URLs, revokes old ones and falls back to the site base', () => {
  const f = fixture()
  const registry = createAssetRegistry(() => 'https://example.test/worldloom/', f.urlApi)
  expect(registry.resolve('assets/stone.png')).toBe('https://example.test/worldloom/assets/stone.png')
  registry.adopt(new Map([['assets/stone.png', new Uint8Array([1, 2, 3])]]))
  expect(registry.resolve('assets/stone.png')).toBe('blob:1')
  expect(registry.resolve('assets/mosaic.png')).toBe('https://example.test/worldloom/assets/mosaic.png')
  expect(f.createObjectURL).toHaveBeenCalledTimes(1)
  expect(f.createObjectURL.mock.calls[0][0].type).toBe('image/png')

  registry.adopt(new Map([
    ['assets/mosaic.png', new Uint8Array([4])],
    ['assets/photo.jpeg', new Uint8Array([5])],
    ['assets/other.webp', new Uint8Array([6])],
  ]))
  expect(registry.resolve('assets/mosaic.png')).toBe('blob:2')
  expect(registry.resolve('assets/stone.png')).toBe('https://example.test/worldloom/assets/stone.png')
  expect(f.revokeObjectURL).toHaveBeenCalledWith('blob:1')
  expect(f.createObjectURL.mock.calls[1][0].type).toBe('image/png')
  expect(f.createObjectURL.mock.calls[2][0].type).toBe('image/jpeg')
  expect(f.createObjectURL.mock.calls[3][0].type).toBe('image/webp')

  registry.clear()
  expect(f.revokeObjectURL).toHaveBeenCalledWith('blob:2')
  expect(f.revokeObjectURL).toHaveBeenCalledWith('blob:3')
  expect(f.revokeObjectURL).toHaveBeenCalledWith('blob:4')
  expect(registry.resolve('assets/mosaic.png')).toBe('https://example.test/worldloom/assets/mosaic.png')
  registry.dispose()
  expect(registry.resolve('assets/mosaic.png')).toBe('https://example.test/worldloom/assets/mosaic.png')
})

test('a failed adopt keeps the previous package assets and revokes partial URLs', () => {
  const f = fixture()
  const registry = createAssetRegistry(() => 'https://example.test/app/', f.urlApi)
  registry.adopt(new Map([['assets/stone.png', new Uint8Array([1])]]))
  expect(registry.resolve('assets/stone.png')).toBe('blob:1')
  f.failOnAttempt(3) // next adopt: first URL succeeds (blob:2), second throws
  expect(() => registry.adopt(new Map([
    ['assets/stone.png', new Uint8Array([9])],
    ['assets/mosaic.png', new Uint8Array([8])],
  ]))).toThrow('blob failed')
  expect(registry.resolve('assets/stone.png')).toBe('blob:1')
  expect(f.revokeObjectURL).toHaveBeenCalledWith('blob:2')
  expect(f.revokeObjectURL).not.toHaveBeenCalledWith('blob:1')
})
