import { parseWorld } from '../world/load'
import { isTexturePath } from '../world/texture-path'
import type { World, WorldError } from '../world/types'
import { readZip, writeZip, type ZipEntry } from './zip'

export const WORLDPACK_FORMAT = 'worldloom.worldpack'
export const WORLDPACK_VERSION = 1
export const MAX_WORLDPACK_BYTES = 16 * 1024 * 1024
export const MAX_MANIFEST_BYTES = 64 * 1024
export const MAX_WORLD_BYTES = 1048576
export const MAX_PACK_ASSETS = 64
export const MAX_ASSET_BYTES = 8 * 1024 * 1024

export type WorldPackAsset = { path: string; bytes: number; sha256: string }
export type WorldPackManifest = {
  format: typeof WORLDPACK_FORMAT
  version: typeof WORLDPACK_VERSION
  world: 'world.json'
  assets: WorldPackAsset[]
}
export type WorldPack = {
  world: World
  worldText: string
  assets: Map<string, Uint8Array>
  manifest: WorldPackManifest
}
export type WorldFile =
  | { kind: 'world'; world: World; worldText: string }
  | ({ kind: 'pack' } & WorldPack)

type Failure = { ok: false; errors: WorldError[] }
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const failure = (code: WorldError['code'], path: string, message: string): Failure =>
  ({ ok: false, errors: [{ code, path, message }] })
const message = (error: unknown) => error instanceof Error ? error.message : String(error)

export function isWorldPackBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
}

export function worldTextures(world: Readonly<World>): string[] {
  const refs = new Set<string>()
  for (const entity of world.entities) if (entity.material.texture) refs.add(entity.material.texture)
  return [...refs].sort()
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw Error('当前环境不支持 SHA-256（Web Crypto 不可用）')
  const digest = await subtle.digest('SHA-256', new Uint8Array(bytes).buffer)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export async function buildWorldPack(worldText: string,
  assets: ReadonlyMap<string, Uint8Array>): Promise<{ ok: true; bytes: Uint8Array } | Failure> {
  const parsed = parseWorld(worldText)
  if (!parsed.ok) return parsed
  const refs = worldTextures(parsed.world)
  if (refs.length > MAX_PACK_ASSETS)
    return failure('SCHEMA_ERROR', '$.assets', `世界引用的纹理数量不能超过 ${MAX_PACK_ASSETS}`)
  const worldBytes = encoder.encode(worldText)
  if (worldBytes.byteLength > MAX_WORLD_BYTES)
    return failure('SCHEMA_ERROR', '$', '世界文件超过 1,048,576 字节')
  try {
    const manifestAssets: WorldPackAsset[] = []
    const files = new Map<string, Uint8Array>()
    for (const ref of refs) {
      const data = assets.get(ref)
      if (!data)
        return failure('SCHEMA_ERROR', `$.assets["${ref}"]`, '世界引用的纹理未提供，无法打包：' + ref)
      if (data.byteLength > MAX_ASSET_BYTES)
        return failure('SCHEMA_ERROR', `$.assets["${ref}"]`, '纹理超过 8 MiB 上限：' + ref)
      manifestAssets.push({ path: ref, bytes: data.byteLength, sha256: await sha256Hex(data) })
      files.set(ref, data)
    }
    const manifest: WorldPackManifest = {
      format: WORLDPACK_FORMAT, version: WORLDPACK_VERSION, world: 'world.json', assets: manifestAssets,
    }
    const manifestBytes = encoder.encode(JSON.stringify(manifest, null, 2) + '\n')
    if (manifestBytes.byteLength > MAX_MANIFEST_BYTES)
      return failure('SCHEMA_ERROR', '$', 'manifest.json 超过 64 KiB 上限')
    const entries: ZipEntry[] = [
      { path: 'manifest.json', data: manifestBytes },
      { path: 'world.json', data: worldBytes },
    ]
    for (const ref of refs) entries.push({ path: ref, data: files.get(ref)! })
    const bytes = writeZip(entries)
    if (bytes.byteLength > MAX_WORLDPACK_BYTES)
      return failure('SCHEMA_ERROR', '$', '世界包超过 16 MiB 上限')
    return { ok: true, bytes }
  } catch (error) {
    return failure('SCHEMA_ERROR', '$', '无法生成世界包：' + message(error))
  }
}

function readManifest(data: Uint8Array): { ok: true; manifest: WorldPackManifest } | Failure {
  if (data.byteLength > MAX_MANIFEST_BYTES)
    return failure('SCHEMA_ERROR', '$', 'manifest.json 超过 64 KiB 上限')
  let value: unknown
  try { value = JSON.parse(decoder.decode(data)) }
  catch (error) { return failure('PARSE_ERROR', '$.manifest', 'manifest.json 不是有效的 JSON：' + message(error)) }
  if (!object(value)) return failure('SCHEMA_ERROR', '$.manifest', 'manifest.json 顶层必须是对象')
  for (const key of Object.keys(value).sort()) {
    if (!['format', 'version', 'world', 'assets'].includes(key))
      return failure('SCHEMA_ERROR', '$.manifest.' + key, '未知字段')
  }
  if (value.format !== WORLDPACK_FORMAT)
    return failure('SCHEMA_ERROR', '$.format', '世界包格式必须是 ' + WORLDPACK_FORMAT)
  if (value.version !== WORLDPACK_VERSION)
    return failure('SCHEMA_ERROR', '$.version', '仅支持世界包版本 1')
  if (value.world !== 'world.json')
    return failure('SCHEMA_ERROR', '$.world', '世界包入口必须是 world.json')
  if (!Array.isArray(value.assets))
    return failure('SCHEMA_ERROR', '$.assets', 'assets 必须是数组')
  if (value.assets.length > MAX_PACK_ASSETS)
    return failure('SCHEMA_ERROR', '$.assets', `资源数量不能超过 ${MAX_PACK_ASSETS}`)
  const assets: WorldPackAsset[] = []
  let previous = ''
  for (let i = 0; i < value.assets.length; i++) {
    const item = value.assets[i]
    const path = `$.assets[${i}]`
    if (!object(item)) return failure('SCHEMA_ERROR', path, '资产项必须是对象')
    for (const key of Object.keys(item).sort()) {
      if (!['path', 'bytes', 'sha256'].includes(key))
        return failure('SCHEMA_ERROR', path + '.' + key, '未知字段')
    }
    if (!isTexturePath(item.path))
      return failure('SCHEMA_ERROR', path + '.path', '资产路径必须是 assets/ 下的安全纹理路径')
    if (previous && item.path <= previous)
      return failure('SCHEMA_ERROR', path + '.path', 'assets 必须按 path 升序排列且不重复')
    previous = item.path
    if (typeof item.bytes !== 'number' || !Number.isInteger(item.bytes) ||
        item.bytes < 0 || item.bytes > MAX_ASSET_BYTES)
      return failure('SCHEMA_ERROR', path + '.bytes', '字节数必须是 0 至 8388608 的整数')
    if (typeof item.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(item.sha256))
      return failure('SCHEMA_ERROR', path + '.sha256', 'sha256 必须是 64 位小写十六进制')
    assets.push({ path: item.path, bytes: item.bytes, sha256: item.sha256 })
  }
  return {
    ok: true,
    manifest: { format: WORLDPACK_FORMAT, version: WORLDPACK_VERSION, world: 'world.json', assets },
  }
}

export async function parseWorldPack(bytes: Uint8Array): Promise<({ ok: true } & WorldPack) | Failure> {
  if (bytes.byteLength > MAX_WORLDPACK_BYTES)
    return failure('SCHEMA_ERROR', '$', '世界包超过 16 MiB 上限')
  const zip = readZip(bytes)
  if (!zip.ok) return failure('PARSE_ERROR', '$', zip.error)
  const entries = new Map<string, Uint8Array>()
  for (const entry of zip.entries) entries.set(entry.path, entry.data)
  const manifestData = entries.get('manifest.json')
  if (!manifestData) return failure('PARSE_ERROR', '$', '世界包缺少 manifest.json')
  const manifestResult = readManifest(manifestData)
  if (!manifestResult.ok) return manifestResult
  const manifest = manifestResult.manifest
  const worldData = entries.get('world.json')
  if (!worldData) return failure('PARSE_ERROR', '$', '世界包缺少 world.json')
  if (worldData.byteLength > MAX_WORLD_BYTES)
    return failure('SCHEMA_ERROR', '$.world', 'world.json 超过 1,048,576 字节')
  let worldText: string
  try { worldText = decoder.decode(worldData) }
  catch { return failure('PARSE_ERROR', '$', 'world.json 不是有效的 UTF-8 文本') }
  const parsedWorld = parseWorld(worldText)
  if (!parsedWorld.ok) return parsedWorld
  const assets = new Map<string, Uint8Array>()
  const declared = new Set(manifest.assets.map(asset => asset.path))
  for (const name of entries.keys()) {
    if (name === 'manifest.json' || name === 'world.json' || declared.has(name)) continue
    return failure('PARSE_ERROR', '$', '世界包包含未在 manifest 中声明的文件：' + name)
  }
  try {
    for (const asset of manifest.assets) {
      const data = entries.get(asset.path)
      if (!data)
        return failure('SCHEMA_ERROR', `$.assets["${asset.path}"]`, '世界包缺少 manifest 声明的纹理：' + asset.path)
      if (data.byteLength !== asset.bytes)
        return failure('SCHEMA_ERROR', `$.assets["${asset.path}"]`, '纹理字节数与 manifest 不一致：' + asset.path)
      const digest = await sha256Hex(data)
      if (digest !== asset.sha256)
        return failure('SCHEMA_ERROR', `$.assets["${asset.path}"]`, '纹理 SHA-256 与 manifest 不一致：' + asset.path)
      assets.set(asset.path, data)
    }
  } catch (error) {
    return failure('SCHEMA_ERROR', '$', '无法校验世界包：' + message(error))
  }
  for (const ref of worldTextures(parsedWorld.world)) {
    if (!assets.has(ref))
      return failure('SEMANTIC_ERROR', `$.assets["${ref}"]`, '世界引用的纹理未包含在世界包中：' + ref)
  }
  return { ok: true, world: parsedWorld.world, worldText, assets, manifest }
}

export async function readWorldFile(bytes: Uint8Array): Promise<{ ok: true; file: WorldFile } | Failure> {
  if (isWorldPackBytes(bytes)) {
    const packed = await parseWorldPack(bytes)
    if (!packed.ok) return packed
    return { ok: true, file: { kind: 'pack', ...packed } }
  }
  if (bytes.byteLength > MAX_WORLD_BYTES)
    return failure('SCHEMA_ERROR', '$', '世界文件超过 1,048,576 字节')
  let worldText: string
  try { worldText = decoder.decode(bytes) }
  catch { return failure('PARSE_ERROR', '$', '世界文件不是有效的 UTF-8 文本') }
  const parsed = parseWorld(worldText)
  if (!parsed.ok) return parsed
  return { ok: true, file: { kind: 'world', world: parsed.world, worldText } }
}
