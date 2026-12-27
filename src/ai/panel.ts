import type { WorldCommand, WorldStore } from '../edit'
import type { World, WorldError } from '../world/types'
import { buildEditPrompt, buildNewWorldPrompt, describeCommand, parseAiReply } from './index'

type Pending =
  | { kind: 'plan'; commands: WorldCommand[]; revision: number }
  | { kind: 'world'; world: World; revision: number }

export function aiPanel(store: WorldStore, afterLoad: () => void) {
  const root = document.getElementById('ai-panel')!
  const get = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!
  const request = get<HTMLTextAreaElement>('ai-request')
  const prompt = get<HTMLTextAreaElement>('ai-prompt-text')
  const copyStatus = get('ai-copy-status')
  const reply = get<HTMLTextAreaElement>('ai-reply')
  const errors = get('ai-errors')
  const preview = get('ai-preview')
  const apply = get<HTMLButtonElement>('btn-ai-apply')
  const status = get('ai-apply-status')
  let pending: Pending | undefined
  let copyId = 0

  async function copy(mode: 'edit' | 'new') {
    const id = ++copyId
    const text = request.value.trim()
    prompt.hidden = !text
    prompt.value = ''
    if (!text) {
      copyStatus.textContent = '请先填写需求'
      return
    }
    const edit = mode === 'edit'
    prompt.value = edit ? buildEditPrompt(store.getSnapshot(), text) : buildNewWorldPrompt(text)
    copyStatus.textContent = ''
    try {
      await navigator.clipboard.writeText(prompt.value)
      if (id === copyId) copyStatus.textContent = edit
        ? '已复制修改提示词，请粘贴给你的 AI，再把它的 JSON 回复贴到下方'
        : '已复制新建世界提示词，请粘贴给你的 AI（AI 会返回完整 .world.json），再把回复贴到下方'
    } catch {
      if (id === copyId) copyStatus.textContent = '无法写入剪贴板。已生成提示词，请手动复制下方文本'
    }
  }
  get('btn-ai-copy-edit').onclick = () => copy('edit')
  get('btn-ai-copy-new').onclick = () => copy('new')

  function clear(message = '') {
    pending = undefined
    apply.disabled = true
    apply.textContent = '应用修改'
    preview.textContent = message
    errors.hidden = true
    errors.textContent = ''
    status.textContent = ''
  }

  function report(items: WorldError[], failedIndex = -1) {
    const prefix = failedIndex >= 0 ? `第 ${failedIndex + 1} 条命令：` : ''
    errors.textContent = items.map(e => prefix + e.path + ': ' + e.message).join('\n')
    errors.hidden = false
    console.error(items)
  }

  const stale = '世界已变化，请重新解析并预览'
  store.subscribe(() => {
    if (pending && pending.revision !== store.getRevision()) clear(stale)
  })
  reply.oninput = () => clear()
  get('btn-ai-preview').onclick = () => {
    clear()
    const parsed = parseAiReply(reply.value)
    if (!parsed.ok) return report(parsed.errors)
    const revision = store.getRevision()
    if (parsed.reply.kind === 'plan') {
      const { commands, summary } = parsed.reply.plan
      const result = store.previewBatch(commands)
      if (!result.ok) return report(result.errors, result.failedIndex)
      preview.textContent = [
        summary, `将应用 ${commands.length} 条命令（作为一步撤销）`,
        ...commands.map((cmd, i) => `${i + 1}. ${describeCommand(cmd)}`)
      ].filter(Boolean).join('\n')
      apply.textContent = `应用 ${commands.length} 条修改（可撤销）`
      pending = { kind: 'plan', commands, revision }
    } else {
      const { world } = parsed.reply
      preview.textContent = `整份新世界：${world.meta.name} · ${world.entities.length} 个实体`
      const warning = document.createElement('b')
      warning.textContent = '应用将替换整个世界并清空撤销历史，不可撤销'
      preview.append(warning)
      apply.textContent = '替换整个世界（清空历史）'
      pending = { kind: 'world', world, revision }
    }
    preview.scrollTop = 0
    apply.disabled = false
  }

  apply.onclick = () => {
    const action = pending
    if (!action) return
    if (action.revision !== store.getRevision()) return clear(stale)
    // 提交同步通知订阅者，先取走本次预览。
    clear()
    if (action.kind === 'plan') {
      const result = store.dispatchBatch(action.commands)
      if (!result.ok) return report(result.errors, result.failedIndex)
      status.textContent = `已应用 ${result.applied} 条修改，可用撤销回退`
    } else {
      const result = store.load(JSON.stringify(action.world, null, 2))
      if (!result.ok) return report(result.errors)
      afterLoad()
      status.textContent = '已替换整个世界，撤销历史已清空'
    }
    reply.value = ''
  }
}
