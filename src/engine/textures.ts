import { resolveAssetUrl } from '../assets/url'

type Entry = 'loading' | 'failed' | { group: GPUBindGroup }

// Texture bind-group cache. Before a texture is ready (or when it fails) the
// caller receives the shared white 1x1 group, so geometry and pipelines never
// have to be rebuilt. Once decoding finishes, the next frame picks it up.
export function textureStore(device: GPUDevice, layout: GPUBindGroupLayout, base: () => string) {
  const sampler = device.createSampler({
    addressModeU: 'repeat', addressModeV: 'repeat',
    magFilter: 'linear', minFilter: 'linear',
  })
  const bind = (view: GPUTextureView) => device.createBindGroup({
    layout,
    entries: [{ binding: 0, resource: view }, { binding: 1, resource: sampler }],
  })
  const white = device.createTexture({
    size: [1, 1], format: 'rgba8unorm-srgb',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  device.queue.writeTexture(
    { texture: white }, new Uint8Array([255, 255, 255, 255]),
    { bytesPerRow: 4, rowsPerImage: 1 }, [1, 1],
  )
  const whiteGroup = bind(white.createView())
  const cache = new Map<string, Entry>()

  async function load(url: string) {
    let bitmap: ImageBitmap | undefined
    try {
      const response = await fetch(url)
      if (!response.ok) throw Error('HTTP ' + response.status)
      bitmap = await createImageBitmap(await response.blob())
      const limit = device.limits.maxTextureDimension2D
      if (bitmap.width > limit || bitmap.height > limit) throw Error('纹理尺寸超过 WebGPU 限制')
      const texture = device.createTexture({
        size: [bitmap.width, bitmap.height],
        format: 'rgba8unorm-srgb',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      })
      device.queue.copyExternalImageToTexture(
        { source: bitmap, flipY: true },
        { texture },
        [bitmap.width, bitmap.height],
      )
      cache.set(url, { group: bind(texture.createView()) })
    } catch (error) {
      cache.set(url, 'failed')
      console.error('纹理加载失败，已回退为白色：' + url, error)
    } finally {
      bitmap?.close()
    }
  }

  return {
    group(ref?: string): GPUBindGroup {
      if (!ref) return whiteGroup
      const url = resolveAssetUrl(ref, base())
      const entry = cache.get(url)
      if (!entry) {
        cache.set(url, 'loading')
        void load(url)
        return whiteGroup
      }
      return typeof entry === 'object' ? entry.group : whiteGroup
    },
  }
}
