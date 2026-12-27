import { afterEach, expect, test, vi } from 'vitest'
import source from '../worlds/tower-floor-01.world.json'
import { validate } from '../src/world/validate'
import type { World } from '../src/world/types'
import { crc32, readZip, writeZip, type ZipEntry } from '../src/package/zip'
import {
  buildWorldPack, isWorldPackBytes, parseWorldPack, readWorldFile, worldTextures,
  MAX_ASSET_BYTES, MAX_WORLDPACK_BYTES,
} from '../src/package/pack'
import { collectWorldAssets } from '../src/package/browser'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const bytes = (value: string) => encoder.encode(value)
function parsed(value: unknown): World {
  const result = validate(value)
  if (!result.ok) throw Error(JSON.stringify(result.errors))
  return result.world
}
const world = parsed(source)
const worldText = JSON.stringify(world, null, 2) + '\n'
const assetMap = () => new Map<string, Uint8Array>([
  ['assets/mosaic.png', bytes('mosaic-image-bytes')],
  ['assets/stone.png', bytes('stone-image-bytes')],
])

function readOk(data: Uint8Array) {
  const result = readZip(data)
  if (!result.ok) throw Error(result.error)
  return result.entries
}

function rewrite(data: Uint8Array, change: (manifest: any) => void): Uint8Array {
  const entries = readOk(data)
  const manifest = JSON.parse(decoder.decode(entries.find(entry => entry.path === 'manifest.json')!.data))
  change(manifest)
  return writeZip(entries.map(entry => entry.path === 'manifest.json'
    ? { path: entry.path, data: bytes(JSON.stringify(manifest, null, 2) + '\n') }
    : entry))
}

test('crc32 matches its reference vector and stored ZIP round-trips deterministically', () => {
  expect(crc32(bytes('123456789'))).toBe(0xcbf43926)
  const entries: ZipEntry[] = [
    { path: 'world.json', data: bytes('{"schemaVersion":0}') },
    { path: 'assets/测试.png', data: new Uint8Array([1, 2, 3, 4]) },
  ]
  const first = writeZip(entries), second = writeZip(entries)
  expect(Array.from(first)).toEqual(Array.from(second))
  const read = readOk(first)
  expect(read.map(entry => entry.path)).toEqual(['world.json', 'assets/测试.png'])
  expect(Array.from(read[1].data)).toEqual([1, 2, 3, 4])
})

test('zip reader rejects truncation, CRC corruption, deflate, encryption, ZIP64 and duplicate paths', () => {
  const zip = writeZip([{ path: 'hello.txt', data: bytes('hello world') }])
  const dataOffset = 30 + encoder.encode('hello.txt').length
  const corrupt = zip.slice()
  corrupt[dataOffset + 2] ^= 0xff
  expect(readZip(corrupt)).toMatchObject({ ok: false })
  expect(readZip(zip.slice(0, zip.length - 8))).toMatchObject({ ok: false })
  const eocd = zip.length - 22
  const view = new DataView(zip.buffer)
  const central = view.getUint32(eocd + 16, true)

  const deflated = zip.slice(); new DataView(deflated.buffer).setUint16(central + 10, 8, true)
  expect(readZip(deflated)).toMatchObject({ ok: false, error: expect.stringContaining('stored') })
  const encrypted = zip.slice(); new DataView(encrypted.buffer).setUint16(central + 8, 0x0801, true)
  expect(readZip(encrypted)).toMatchObject({ ok: false, error: expect.stringContaining('加密') })
  const zip64 = zip.slice(); const zview = new DataView(zip64.buffer)
  zview.setUint16(eocd + 8, 0xffff, true); zview.setUint16(eocd + 10, 0xffff, true)
  expect(readZip(zip64)).toMatchObject({ ok: false, error: expect.stringContaining('ZIP64') })
  expect(() => writeZip([
    { path: 'assets/a.png', data: new Uint8Array([1]) },
    { path: 'assets/a.png', data: new Uint8Array([2]) },
  ])).toThrow(/重复/)
})

test('worldpack round-trips world and referenced textures deterministically', async () => {
  const assets = assetMap()
  assets.set('assets/unused.png', bytes('unused'))
  const built = await buildWorldPack(worldText, assets)
  if (!built.ok) throw Error(JSON.stringify(built.errors))
  expect(isWorldPackBytes(built.bytes)).toBe(true)
  const again = await buildWorldPack(worldText, assets)
  if (!again.ok) throw Error(JSON.stringify(again.errors))
  expect(Array.from(built.bytes)).toEqual(Array.from(again.bytes))
  const paths = readOk(built.bytes).map(entry => entry.path)
  expect(paths).toEqual(['manifest.json', 'world.json', 'assets/mosaic.png', 'assets/stone.png'])

  const pack = await parseWorldPack(built.bytes)
  if (!pack.ok) throw Error(JSON.stringify(pack.errors))
  expect(pack.world).toEqual(world)
  expect(pack.worldText).toBe(worldText)
  expect(pack.manifest.format).toBe('worldloom.worldpack')
  expect(pack.manifest.version).toBe(1)
  expect(pack.manifest.world).toBe('world.json')
  expect(pack.manifest.assets.map(asset => asset.path)).toEqual(['assets/mosaic.png', 'assets/stone.png'])
  expect(pack.manifest.assets.map(asset => asset.bytes)).toEqual([18, 17])
  for (const asset of pack.manifest.assets) expect(asset.sha256).toMatch(/^[0-9a-f]{64}$/)
  expect(decoder.decode(pack.assets.get('assets/stone.png'))).toBe('stone-image-bytes')
  expect(pack.assets.has('assets/unused.png')).toBe(false)
  expect(worldTextures(world)).toEqual(['assets/mosaic.png', 'assets/stone.png'])
})

test('a world without textures packs with an empty asset list', async () => {
  const plain = parsed({ ...source, entities: [{ ...source.entities[0], id: 'only' }] })
  const text = JSON.stringify(plain, null, 2) + '\n'
  const built = await buildWorldPack(text, new Map())
  if (!built.ok) throw Error(JSON.stringify(built.errors))
  const pack = await parseWorldPack(built.bytes)
  if (!pack.ok) throw Error(JSON.stringify(pack.errors))
  expect(pack.assets.size).toBe(0)
  expect(pack.manifest.assets).toEqual([])
  const file = await readWorldFile(built.bytes)
  expect(file).toMatchObject({ ok: true, file: { kind: 'pack', world: plain } })
})

test('worldpack builder rejects missing, oversized and too many textures', async () => {
  const missing = assetMap(); missing.delete('assets/stone.png')
  const noStone = await buildWorldPack(worldText, missing)
  expect(noStone).toMatchObject({
    ok: false,
    errors: [{ path: '$.assets["assets/stone.png"]', message: expect.stringContaining('未提供') }],
  })

  const oversized = assetMap(); oversized.set('assets/mosaic.png', new Uint8Array(MAX_ASSET_BYTES + 1))
  const big = await buildWorldPack(worldText, oversized)
  expect(big).toMatchObject({
    ok: false,
    errors: [{ path: '$.assets["assets/mosaic.png"]', message: expect.stringContaining('8 MiB') }],
  })

  const many = parsed({
    ...source,
    entities: Array.from({ length: 65 }, (_, i) => ({
      ...source.entities[0], id: 'item-' + i,
      material: { pattern: 'none', patternScale: 1, texture: `assets/t${i}.png` },
    })),
  })
  const tooMany = await buildWorldPack(JSON.stringify(many), new Map())
  expect(tooMany).toMatchObject({
    ok: false, errors: [{ path: '$.assets', message: expect.stringContaining('64') }],
  })
  const invalidWorld = await buildWorldPack('{"schemaVersion":1}', new Map())
  expect(invalidWorld).toMatchObject({ ok: false })
})

test('manifest schema errors report precise field paths', async () => {
  const built = await buildWorldPack(worldText, assetMap())
  if (!built.ok) throw Error(JSON.stringify(built.errors))
  const cases: [string, (manifest: any) => void][] = [
    ['$.format', manifest => { manifest.format = 'other' }],
    ['$.version', manifest => { manifest.version = 2 }],
    ['$.world', manifest => { manifest.world = 'scene.json' }],
    ['$.assets[0].sha256', manifest => { manifest.assets[0].sha256 = manifest.assets[0].sha256.toUpperCase() }],
    ['$.assets[0].extra', manifest => { manifest.assets[0].extra = true }],
    ['$.assets[1].path', manifest => {
      const first = manifest.assets[0]
      manifest.assets[0] = manifest.assets[1]
      manifest.assets[1] = first
    }],
  ]
  for (const [path, change] of cases) {
    const result = await parseWorldPack(rewrite(built.bytes, change))
    expect(result).toMatchObject({ ok: false, errors: [{ path }] })
  }
  const tampered = await parseWorldPack(rewrite(built.bytes, manifest => {
    manifest.assets[0].sha256 = '0'.repeat(64)
  }))
  expect(tampered).toMatchObject({
    ok: false,
    errors: [{ path: '$.assets["assets/mosaic.png"]', message: expect.stringContaining('SHA-256') }],
  })
  const wrongBytes = await parseWorldPack(rewrite(built.bytes, manifest => {
    manifest.assets[0].bytes += 1
  }))
  expect(wrongBytes).toMatchObject({
    ok: false,
    errors: [{ path: '$.assets["assets/mosaic.png"]', message: expect.stringContaining('字节数') }],
  })
})

test('missing referenced assets and undeclared files are rejected', async () => {
  const built = await buildWorldPack(worldText, assetMap())
  if (!built.ok) throw Error(JSON.stringify(built.errors))
  const entries = readOk(built.bytes)
  // Remove stone from the manifest too: the world now references a missing asset.
  const manifest = JSON.parse(decoder.decode(entries.find(entry => entry.path === 'manifest.json')!.data))
  manifest.assets = manifest.assets.filter((asset: any) => asset.path !== 'assets/stone.png')
  const baseEntries = entries.filter(entry => entry.path !== 'assets/stone.png').map(entry =>
    entry.path === 'manifest.json' ? { ...entry, data: bytes(JSON.stringify(manifest, null, 2) + '\n') } : entry)
  const missing = await parseWorldPack(writeZip(baseEntries))
  expect(missing).toMatchObject({
    ok: false,
    errors: [{ code: 'SEMANTIC_ERROR', path: '$.assets["assets/stone.png"]', message: expect.stringContaining('未包含') }],
  })

  const extra = await parseWorldPack(writeZip([...entries, { path: 'assets/extra.png', data: bytes('x') }]))
  expect(extra).toMatchObject({
    ok: false, errors: [{ code: 'PARSE_ERROR', path: '$', message: expect.stringContaining('未在 manifest') }],
  })
})

test('parseWorldPack rejects non-zips and packages above the size cap; readWorldFile reads plain JSON', async () => {
  const notZip = await parseWorldPack(bytes('not a zip'))
  expect(notZip).toMatchObject({ ok: false, errors: [{ code: 'PARSE_ERROR', path: '$' }] })
  const huge = await parseWorldPack(new Uint8Array(MAX_WORLDPACK_BYTES + 1))
  expect(huge).toMatchObject({ ok: false, errors: [{ code: 'SCHEMA_ERROR', path: '$', message: expect.stringContaining('16 MiB') }] })

  const plain = await readWorldFile(bytes(worldText))
  if (!plain.ok) throw Error(JSON.stringify(plain.errors))
  expect(plain.file.kind).toBe('world')
  expect(plain.file.world).toEqual(world)
  const badUtf8 = await readWorldFile(new Uint8Array([0xff, 0xfe]))
  expect(badUtf8).toMatchObject({ ok: false, errors: [{ code: 'PARSE_ERROR', path: '$' }] })
  const badJson = await readWorldFile(bytes('{'))
  expect(badJson).toMatchObject({ ok: false, errors: [{ code: 'PARSE_ERROR', path: '$' }] })
})

test('collectWorldAssets fetches each referenced texture once through the resolver', async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
  const fetchMock = vi.fn(async (url: string | URL | Request) => {
    const name = String(url)
    if (name.endsWith('mosaic.png')) return new Response(png)
    if (name.endsWith('stone.png')) return new Response(png)
    return new Response('missing', { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)
  const resolved: string[] = []
  const good = await collectWorldAssets(world, ref => {
    resolved.push(ref)
    return 'https://example.test/app/' + ref
  })
  if (!good.ok) throw Error(JSON.stringify(good.errors))
  expect([...good.assets.keys()]).toEqual(['assets/mosaic.png', 'assets/stone.png'])
  expect(resolved).toEqual(['assets/mosaic.png', 'assets/stone.png'])
  expect(fetchMock).toHaveBeenCalledTimes(2)
  vi.stubGlobal('fetch', vi.fn(async () => new Response('missing', { status: 404 })))
  const bad = await collectWorldAssets(world, ref => 'https://example.test/app/' + ref)
  expect(bad).toMatchObject({
    ok: false,
    errors: [{ path: '$.assets["assets/mosaic.png"]', message: expect.stringContaining('HTTP 404') }],
  })
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>SPA fallback</html>')))
  const notImage = await collectWorldAssets(world, ref => 'https://example.test/app/' + ref)
  expect(notImage).toMatchObject({
    ok: false,
    errors: [{ path: '$.assets["assets/mosaic.png"]', message: expect.stringContaining('不是有效的') }],
  })
})
