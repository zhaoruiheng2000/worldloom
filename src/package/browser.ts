import type { World, WorldError } from '../world/types'
import { MAX_ASSET_BYTES, worldTextures } from './pack'

function looksLikeImage(data: Uint8Array): boolean {
  const png = data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47 &&
    data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a
  const jpeg = data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
  const webp = data.length >= 12 && data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46 &&
    data[8] === 0x57 && data[9] === 0x45 && data[10] === 0x42 && data[11] === 0x50
  return png || jpeg || webp
}

// Collect every texture referenced by the snapshot once, through the same
// resolver the renderer uses (site assets or already-imported package blobs).
export async function collectWorldAssets(world: Readonly<World>, resolve: (ref: string) => string):
  Promise<{ ok: true; assets: Map<string, Uint8Array> } | { ok: false; errors: WorldError[] }> {
  const assets = new Map<string, Uint8Array>()
  for (const ref of worldTextures(world)) {
    try {
      const response = await fetch(resolve(ref))
      if (!response.ok) throw Error('HTTP ' + response.status)
      const data = new Uint8Array(await response.arrayBuffer())
      if (data.byteLength > MAX_ASSET_BYTES) throw Error('纹理超过 8 MiB 上限')
      if (!looksLikeImage(data)) throw Error('不是有效的 PNG/JPEG/WebP 纹理')
      assets.set(ref, data)
    } catch (error) {
      return {
        ok: false,
        errors: [{
          code: 'SEMANTIC_ERROR', path: `$.assets["${ref}"]`,
          message: `无法读取纹理 ${ref}，无法打包：` + (error instanceof Error ? error.message : String(error)),
        }],
      }
    }
  }
  return { ok: true, assets }
}
