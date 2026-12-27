// Resolve stable, origin-relative asset paths against the app's base URI so
// Vite's base:'./' keeps working when deployed under a sub-path.
export function resolveAssetUrl(ref: string, base: string): string {
  return new URL(ref, base).href
}
