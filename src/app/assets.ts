import { resolveAssetUrl } from '../assets/url'

type UrlApi = { createObjectURL(blob: Blob): string; revokeObjectURL(url: string): void }
type Files = ReadonlyMap<string, Uint8Array>

export type AssetRegistry = {
  resolve(ref: string): string
  adopt(files: Files): void
  clear(): void
  dispose(): void
}

function mimeFor(ref: string): string {
  if (ref.endsWith('.png')) return 'image/png'
  if (ref.endsWith('.webp')) return 'image/webp'
  if (ref.endsWith('.jpg') || ref.endsWith('.jpeg')) return 'image/jpeg'
  return 'application/octet-stream'
}

// Package assets live under their canonical `assets/...` references while the
// browser serves them from in-memory object URLs. Everything else resolves
// against the site base so sub-path deployments keep working.
export function createAssetRegistry(base: () => string, urlApi: UrlApi = URL): AssetRegistry {
  const overrides = new Map<string, string>()
  function revoke(urls: Iterable<string>) {
    for (const url of urls) {
      try { urlApi.revokeObjectURL(url) } catch { /* already gone */ }
    }
  }
  function clear() {
    revoke(overrides.values())
    overrides.clear()
  }
  return {
    resolve(ref: string) {
      return overrides.get(ref) ?? resolveAssetUrl(ref, base())
    },
    adopt(files: Files) {
      const next = new Map<string, string>()
      try {
        for (const [ref, bytes] of files) {
          const copy = new Uint8Array(bytes.byteLength)
          copy.set(bytes)
          next.set(ref, urlApi.createObjectURL(new Blob([copy.buffer], { type: mimeFor(ref) })))
        }
      } catch (error) {
        revoke(next.values())
        throw error
      }
      revoke(overrides.values())
      overrides.clear()
      for (const [ref, url] of next) overrides.set(ref, url)
    },
    clear,
    dispose: clear,
  }
}
