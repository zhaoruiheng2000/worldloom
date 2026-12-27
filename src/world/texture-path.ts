export const MAX_TEXTURE_PATH = 200

const SAFE_TEXTURE_PATH = /^assets\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:png|webp|jpe?g)$/

// A texture reference is an asset-relative path, never a URL or filesystem path.
export function isTexturePath(value: unknown): value is string {
  return typeof value === 'string' &&
    value.length > 0 && value.length <= MAX_TEXTURE_PATH &&
    !value.includes('..') && SAFE_TEXTURE_PATH.test(value)
}
