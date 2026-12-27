import type { WorldCommand } from '../edit'
import type { World, WorldError } from '../world/types'
import { validate } from '../world/validate'
export { describeCommand } from './describe'
export { buildEditPrompt, buildNewWorldPrompt } from './prompt'

export type AiPlan = {
  kind: 'worldloom.ai-plan'
  version: 1
  summary?: string
  commands: WorldCommand[]
}
export type AiReply = { kind: 'plan'; plan: AiPlan } | { kind: 'world'; world: World }
export type ParseAiResult = { ok: true; reply: AiReply } | { ok: false; errors: WorldError[] }

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function parseAiReply(text: string): ParseAiResult {
  let value: unknown
  try {
    const raw = text.trim()
    const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*)\r?\n[ \t]*```$/i.exec(raw)
    value = JSON.parse(fenced ? fenced[1] : raw)
  } catch {
    return { ok: false, errors: [{ code: 'PARSE_ERROR', path: '$', message: '请只提供一个合法 JSON 对象' }] }
  }
  if (!record(value))
    return { ok: false, errors: [{ code: 'PARSE_ERROR', path: '$', message: '顶层必须是对象' }] }
  if (Object.hasOwn(value, 'schemaVersion')) {
    const result = validate(value)
    return result.ok ? { ok: true, reply: { kind: 'world', world: result.world } } : result
  }

  const errors: WorldError[] = []
  function error(path: string, message: string) {
    errors.push({ code: 'SCHEMA_ERROR', path, message })
  }
  if (value.kind !== 'worldloom.ai-plan') {
    error(Object.hasOwn(value, 'kind') ? '$.kind' : '$', '需要 worldloom.ai-plan 或完整世界文档')
    return { ok: false, errors }
  }
  for (const key of Object.keys(value).sort()) {
    if (!['kind', 'version', 'summary', 'commands'].includes(key)) error('$.' + key, '未知字段')
  }
  if (value.version !== 1) error('$.version', '版本必须为整数 1')
  const { summary, commands } = value
  if (summary !== undefined && (typeof summary !== 'string' || [...summary].length > 500))
    error('$.summary', '摘要必须是不超过 500 字的字符串')
  if (!Array.isArray(commands) || !commands.length || commands.length > 200)
    error('$.commands', '必须提供 1 至 200 条命令')
  else commands.forEach((command, i) => {
    const path = '$.commands[' + i + ']'
    if (!record(command)) error(path, '命令必须是对象')
    else if (typeof command.type !== 'string') error(path + '.type', '必须提供字符串类型的命令名')
  })
  if (errors.length) return { ok: false, errors }
  // 信封通过后仍须由 Store 在当前世界上验证命令。
  return { ok: true, reply: { kind: 'plan', plan: value as AiPlan } }
}
