// Zero-dependency stored-only ZIP writer/reader (no compression, no ZIP64).
// Timestamps are fixed to DOS 1980-01-01 so identical entries give identical bytes.
export type ZipEntry = { path: string; data: Uint8Array }
export type ZipReadResult = { ok: true; entries: ZipEntry[] } | { ok: false; error: string }

const LOCAL_SIG = 0x04034b50
const CENTRAL_SIG = 0x02014b50
const EOCD_SIG = 0x06054b50
const UTF8_FLAG = 0x0800
const DOS_DATE = 0x0021 // 1980-01-01
const encoder = new TextEncoder()

let table: Uint32Array | undefined
function crcTable() {
  if (table) return table
  table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
}

export function crc32(data: Uint8Array): number {
  const t = crcTable()
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) crc = t[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function fail(error: string): ZipReadResult { return { ok: false, error } }

export function writeZip(entries: readonly ZipEntry[]): Uint8Array {
  if (entries.length > 0xffff) throw Error('ZIP 条目数量过多')
  const names = new Set<string>()
  const prepared = entries.map(entry => {
    if (!entry.path || entry.path.includes('\0')) throw Error('ZIP 条目路径无效')
    if (names.has(entry.path)) throw Error('ZIP 条目路径重复：' + entry.path)
    names.add(entry.path)
    const name = encoder.encode(entry.path)
    if (name.length > 0xffff) throw Error('ZIP 条目路径过长')
    if (entry.data.byteLength > 0xffffffff) throw Error('ZIP 条目数据过大')
    return { name, data: entry.data, crc: crc32(entry.data) }
  })
  let localSize = 0, centralSize = 0
  for (const p of prepared) {
    localSize += 30 + p.name.length + p.data.length
    centralSize += 46 + p.name.length
  }
  const total = localSize + centralSize + 22
  if (total > 0xffffffff) throw Error('ZIP 总大小超过 4 GiB')
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  let offset = 0
  const localOffsets: number[] = []
  for (const p of prepared) {
    localOffsets.push(offset)
    view.setUint32(offset, LOCAL_SIG, true); offset += 4
    view.setUint16(offset, 20, true); offset += 2 // version needed
    view.setUint16(offset, UTF8_FLAG, true); offset += 2
    view.setUint16(offset, 0, true); offset += 2 // stored
    view.setUint16(offset, 0, true); offset += 2 // 00:00:00
    view.setUint16(offset, DOS_DATE, true); offset += 2
    view.setUint32(offset, p.crc, true); offset += 4
    view.setUint32(offset, p.data.length, true); offset += 4
    view.setUint32(offset, p.data.length, true); offset += 4
    view.setUint16(offset, p.name.length, true); offset += 2
    view.setUint16(offset, 0, true); offset += 2
    out.set(p.name, offset); offset += p.name.length
    out.set(p.data, offset); offset += p.data.length
  }
  const centralStart = offset
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i]
    view.setUint32(offset, CENTRAL_SIG, true); offset += 4
    view.setUint16(offset, 20, true); offset += 2 // version made by
    view.setUint16(offset, 20, true); offset += 2 // version needed
    view.setUint16(offset, UTF8_FLAG, true); offset += 2
    view.setUint16(offset, 0, true); offset += 2 // stored
    view.setUint16(offset, 0, true); offset += 2
    view.setUint16(offset, DOS_DATE, true); offset += 2
    view.setUint32(offset, p.crc, true); offset += 4
    view.setUint32(offset, p.data.length, true); offset += 4
    view.setUint32(offset, p.data.length, true); offset += 4
    view.setUint16(offset, p.name.length, true); offset += 2
    view.setUint16(offset, 0, true); offset += 2 // extra
    view.setUint16(offset, 0, true); offset += 2 // comment
    view.setUint16(offset, 0, true); offset += 2 // disk start
    view.setUint16(offset, 0, true); offset += 2 // internal attrs
    view.setUint32(offset, 0, true); offset += 4 // external attrs
    view.setUint32(offset, localOffsets[i], true); offset += 4
    out.set(p.name, offset); offset += p.name.length
  }
  const centralEnd = offset
  view.setUint32(offset, EOCD_SIG, true); offset += 4
  view.setUint16(offset, 0, true); offset += 2
  view.setUint16(offset, 0, true); offset += 2
  view.setUint16(offset, prepared.length, true); offset += 2
  view.setUint16(offset, prepared.length, true); offset += 2
  view.setUint32(offset, centralEnd - centralStart, true); offset += 4
  view.setUint32(offset, centralStart, true); offset += 4
  view.setUint16(offset, 0, true); offset += 2
  if (offset !== total) throw Error('ZIP 写入长度不一致')
  return out
}

export function readZip(bytes: Uint8Array): ZipReadResult {
  if (bytes.length < 22) return fail('不是有效的 ZIP：文件过短')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let eocd = -1
  const min = Math.max(0, bytes.length - 22 - 0xffff)
  for (let i = bytes.length - 22; i >= min; i--) {
    if (view.getUint32(i, true) === EOCD_SIG && i + 22 + view.getUint16(i + 20, true) === bytes.length) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return fail('不是有效的 ZIP：找不到中央目录结尾')
  const disk = view.getUint16(eocd + 4, true)
  const centralDisk = view.getUint16(eocd + 6, true)
  const entriesDisk = view.getUint16(eocd + 8, true)
  const entriesTotal = view.getUint16(eocd + 10, true)
  const centralSize = view.getUint32(eocd + 12, true)
  const centralOffset = view.getUint32(eocd + 16, true)
  if (disk !== 0 || centralDisk !== 0 || entriesDisk !== entriesTotal)
    return fail('不支持多磁盘 ZIP')
  if (entriesTotal === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff)
    return fail('不支持 ZIP64')
  if (entriesTotal > 4096) return fail('ZIP 条目数量过多')
  if (centralOffset + centralSize !== eocd) return fail('ZIP 中央目录位置或大小不正确')
  let p = centralOffset
  const entries: ZipEntry[] = []
  const seen = new Set<string>()
  for (let i = 0; i < entriesTotal; i++) {
    if (p + 46 > eocd || view.getUint32(p, true) !== CENTRAL_SIG) return fail('ZIP 中央目录条目损坏')
    const flags = view.getUint16(p + 8, true)
    const method = view.getUint16(p + 10, true)
    const crc = view.getUint32(p + 16, true)
    const compressed = view.getUint32(p + 20, true)
    const uncompressed = view.getUint32(p + 24, true)
    const nameLength = view.getUint16(p + 28, true)
    const extraLength = view.getUint16(p + 30, true)
    const commentLength = view.getUint16(p + 32, true)
    const diskStart = view.getUint16(p + 34, true)
    const localOffset = view.getUint32(p + 42, true)
    if (flags & 0x0001) return fail('不支持加密的 ZIP')
    if (flags & 0x0008) return fail('不支持带 data descriptor 的 ZIP')
    if (flags & ~UTF8_FLAG) return fail('不支持的 ZIP 标志位')
    if (method !== 0) return fail('仅支持不压缩（stored）的 ZIP 条目')
    if (compressed !== uncompressed) return fail('ZIP 条目的压缩前后长度不一致')
    if (compressed === 0xffffffff || uncompressed === 0xffffffff || localOffset === 0xffffffff)
      return fail('不支持 ZIP64')
    if (diskStart !== 0) return fail('不支持多磁盘 ZIP')
    const nameStart = p + 46
    const next = nameStart + nameLength + extraLength + commentLength
    if (next > eocd) return fail('ZIP 中央目录越界')
    let name: string
    try { name = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(nameStart, nameStart + nameLength)) }
    catch { return fail('ZIP 文件名不是有效的 UTF-8') }
    if (!name || name.includes('\0')) return fail('ZIP 条目路径无效')
    if (seen.has(name)) return fail('ZIP 条目路径重复：' + name)
    seen.add(name)
    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== LOCAL_SIG)
      return fail('ZIP 本地文件头损坏')
    const localFlags = view.getUint16(localOffset + 6, true)
    const localMethod = view.getUint16(localOffset + 8, true)
    const localCrc = view.getUint32(localOffset + 14, true)
    const localCompressed = view.getUint32(localOffset + 18, true)
    const localUncompressed = view.getUint32(localOffset + 22, true)
    const localNameLength = view.getUint16(localOffset + 26, true)
    const localExtraLength = view.getUint16(localOffset + 28, true)
    if (localFlags !== flags || localMethod !== method || localCrc !== crc ||
        localCompressed !== compressed || localUncompressed !== uncompressed ||
        localNameLength !== nameLength)
      return fail('ZIP 本地文件头与中央目录不一致')
    const localNameStart = localOffset + 30
    if (localNameStart + localNameLength + localExtraLength > bytes.length)
      return fail('ZIP 本地文件头越界')
    for (let k = 0; k < nameLength; k++)
      if (bytes[localNameStart + k] !== bytes[nameStart + k]) return fail('ZIP 文件名不一致')
    const dataStart = localNameStart + localNameLength + localExtraLength
    const dataEnd = dataStart + compressed
    if (dataEnd > bytes.length) return fail('ZIP 条目数据越界')
    const data = bytes.slice(dataStart, dataEnd)
    if (crc32(data) !== crc) return fail('ZIP 条目的 CRC 校验失败')
    entries.push({ path: name, data })
    p = next
  }
  if (p !== centralOffset + centralSize) return fail('ZIP 中央目录大小不一致')
  return { ok: true, entries }
}
