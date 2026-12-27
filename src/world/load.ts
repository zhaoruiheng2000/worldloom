import { validate, failure } from './validate'
import type { Result } from './types'

export function parseWorld(text: string): Result {
  if (new TextEncoder().encode(text).length > 1048576)
    return failure('世界文件超过 1,048,576 字节','SCHEMA_ERROR')
  let value: unknown
  try { value = JSON.parse(text) }
  catch (e) { return failure('JSON 语法错误，请检查逗号和引号。' + String(e)) }
  return validate(value)
}

export async function readWorld(sequence: number) {
  const response = await fetch('./tower-floor-01.world.json?t=' + sequence,{cache:'no-store'})
  if (!response.ok) throw Error('HTTP ' + response.status)
  return response.text()
}
