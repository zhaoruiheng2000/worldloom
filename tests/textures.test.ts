import { afterEach, expect, test, vi } from 'vitest'
import { textureStore } from '../src/engine/textures'
import { resolveAssetUrl } from '../src/assets/url'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function fixture() {
  vi.stubGlobal('GPUTextureUsage', {
    COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16,
  })
  const createTexture = vi.fn((descriptor: GPUTextureDescriptor) => ({
    descriptor, createView: () => ({ view: descriptor.size }),
  }))
  const createBindGroup = vi.fn((descriptor: GPUBindGroupDescriptor) => ({ descriptor }))
  const copyExternalImageToTexture = vi.fn()
  const writeTexture = vi.fn()
  const device = {
    limits: { maxTextureDimension2D: 8192 },
    createSampler: vi.fn(() => ({ sampler: true })),
    createTexture,
    createBindGroup,
    queue: { copyExternalImageToTexture, writeTexture },
  } as unknown as GPUDevice
  return { device, createTexture, createBindGroup, copyExternalImageToTexture, writeTexture }
}

test('texture store uses white until loaded, caches by resolved URL and reuses the bound group', async () => {
  const f = fixture()
  const close = vi.fn()
  const bitmap = { width: 2, height: 2, close }
  const fetchMock = vi.fn(async () => new Response('encoded image'))
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
  const store = textureStore(f.device, {} as GPUBindGroupLayout,
    ref => resolveAssetUrl(ref, 'https://example.test/worldloom/index.html'))
  const white = store.group()
  expect(store.group('assets/stone.png')).toBe(white)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock).toHaveBeenCalledWith('https://example.test/worldloom/assets/stone.png')
  expect(f.createTexture).toHaveBeenCalledTimes(1)

  await vi.waitFor(() => expect(store.group('assets/stone.png')).not.toBe(white))
  const loaded = store.group('assets/stone.png')
  expect(store.group('assets/stone.png')).toBe(loaded)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(f.createTexture).toHaveBeenCalledTimes(2)
  expect(f.createTexture.mock.calls[1][0].format).toBe('rgba8unorm-srgb')
  expect(f.copyExternalImageToTexture).toHaveBeenCalledWith(
    { source: bitmap, flipY: true }, { texture: expect.anything() }, [2, 2],
  )
  expect(close).toHaveBeenCalledTimes(1)
  expect(f.writeTexture).toHaveBeenCalledTimes(1)
})

test('a failed texture falls back to white, logs once and is not fetched again', async () => {
  const f = fixture()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const fetchMock = vi.fn(async () => new Response('missing', { status: 404 }))
  const bitmap = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('createImageBitmap', bitmap)
  const store = textureStore(f.device, {} as GPUBindGroupLayout,
    ref => resolveAssetUrl(ref, 'http://localhost:5173/'))
  const white = store.group()
  expect(store.group('assets/missing.png')).toBe(white)
  await vi.waitFor(() => expect(error).toHaveBeenCalledTimes(1))
  expect(store.group('assets/missing.png')).toBe(white)
  expect(store.group('assets/missing.png')).toBe(white)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(error).toHaveBeenCalledTimes(1)
  expect(bitmap).not.toHaveBeenCalled()
  expect(f.copyExternalImageToTexture).not.toHaveBeenCalled()
  expect(f.createTexture).toHaveBeenCalledTimes(1)
  expect(String(error.mock.calls[0][0])).toContain('纹理加载失败')
})
