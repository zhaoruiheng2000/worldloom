// Original, deterministic, tileable 128x128 textures for Worldloom.
// Zero dependencies: raw RGBA rows are zlib-compressed into PNG files.
// Run with: node scripts/generate-textures.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SIZE = 128
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'worlds', 'assets')

const clamp = value => Math.max(0, Math.min(255, Math.round(value)))

// Small integer hash -> [0, 1). Same inputs always produce the same grain.
function noise(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function stone(x, y) {
  // Four courses of two 64x32 bricks; odd courses are shifted half a brick.
  // Everything is modulo 128, so opposite edges wrap without a seam.
  const row = Math.floor(y / 32)
  const localX = (x + (row % 2 ? 32 : 0)) % SIZE
  const col = Math.floor(localX / 64)
  const bx = localX % 64
  const by = y % 32
  const brick = row * 2 + col
  const grain = (noise(x, y, 11) - 0.5) * 16
  const mottle = (noise(Math.floor(x / 8), Math.floor(y / 8), 17) - 0.5) * 12
  if (bx < 2 || by < 2) {
    const g = grain * 0.6
    return [clamp(93 + g), clamp(105 + g), clamp(117 + g)]
  }
  const tone = (noise(brick, row, 3) - 0.5) * 18
  let r = 187 + tone + grain + mottle
  let g = 200 + tone + grain + mottle
  let b = 210 + tone + grain + mottle
  // Soft chisel: a lit top/left lip and a shaded bottom/right lip.
  if (bx === 2 || by === 2) { r += 13; g += 13; b += 13 }
  if (bx === 63 || by === 31) { r -= 19; g -= 19; b -= 19 }
  // A few shallow pits and hairline cracks, fixed per brick.
  if (noise(Math.floor(bx / 3), Math.floor(by / 3), brick + 31) < 0.055) { r -= 21; g -= 21; b -= 21 }
  if ((bx * 7 + by * 13 + brick * 17) % 113 === 0) { r -= 26; g -= 26; b -= 26 }
  if (noise(x, y, 23) > 0.975) { r += 17; g += 17; b += 17 }
  return [clamp(r), clamp(g), clamp(b)]
}

function mosaic(x, y) {
  // A 2x2 grid of 64px inlaid tiles: warm sandstone and blue-grey alternate,
  // each with a tiled border and a centred diamond. The pattern is periodic
  // over 128px in both axes.
  const col = Math.floor(x / 64)
  const row = Math.floor(y / 64)
  const tx = x % 64
  const ty = y % 64
  const warm = (col + row) % 2 === 0
  const grain = (noise(x, y, 41) - 0.5) * 9
  const mottle = (noise(Math.floor(x / 4), Math.floor(y / 4), 47) - 0.5) * 8
  const grout = [58, 59, 67]
  if (tx < 2 || ty < 2) {
    return grout.map(v => clamp(v + grain * 0.7))
  }
  const sandstone = warm ? [194, 157, 116] : [89, 113, 130]
  const cream = warm ? [228, 205, 168] : [137, 164, 177]
  const accent = warm ? [160, 88, 60] : [198, 158, 112]
  const deep = warm ? [229, 201, 160] : [78, 100, 115]
  let color = sandstone
  const frame = (tx >= 8 && tx <= 10) || (tx >= 53 && tx <= 55) ||
    (ty >= 8 && ty <= 10) || (ty >= 53 && ty <= 55)
  if (frame) color = cream
  const d = Math.abs(tx - 31.5) + Math.abs(ty - 31.5)
  if (d <= 17) color = accent
  if (d <= 8) color = deep
  // Four small corner studs inside the border.
  const stud = (tx >= 16 && tx <= 19 && ty >= 16 && ty <= 19) ||
    (tx >= 44 && tx <= 47 && ty >= 16 && ty <= 19) ||
    (tx >= 16 && tx <= 19 && ty >= 44 && ty <= 47) ||
    (tx >= 44 && tx <= 47 && ty >= 44 && ty <= 47)
  if (stud) color = deep
  let r = color[0] + grain + mottle
  let g = color[1] + grain + mottle
  let b = color[2] + grain + mottle
  // Tiny bevel inside each tile.
  if (tx === 2 || ty === 2) { r += 10; g += 10; b += 10 }
  if (tx === 63 || ty === 63) { r -= 14; g -= 14; b -= 14 }
  return [clamp(r), clamp(g), clamp(b)]
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

function encodePng(pixel) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const header = Buffer.alloc(13)
  header.writeUInt32BE(SIZE, 0)
  header.writeUInt32BE(SIZE, 4)
  header[8] = 8   // bit depth
  header[9] = 6   // RGBA
  header[10] = 0  // deflate
  header[11] = 0  // adaptive filters
  header[12] = 0  // no interlace
  const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE)
  for (let y = 0; y < SIZE; y++) {
    const rowStart = y * (SIZE * 4 + 1)
    raw[rowStart] = 0 // filter: none
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b] = pixel(x, y)
      const p = rowStart + 1 + x * 4
      raw[p] = r
      raw[p + 1] = g
      raw[p + 2] = b
      raw[p + 3] = 255
    }
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync(OUT, { recursive: true })
for (const [name, pixel] of [['stone.png', stone], ['mosaic.png', mosaic]]) {
  const file = resolve(OUT, name)
  writeFileSync(file, encodePng(pixel))
  console.log('wrote ' + name + ' (128x128)')
}
