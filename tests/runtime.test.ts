import { afterEach, expect, test, vi } from 'vitest'
import source from '../worlds/tower-floor-01.world.json'

const gpu = vi.hoisted(() => ({ replace: vi.fn(), draw: vi.fn() }))
vi.mock('../src/engine/renderer', () => ({ renderer: vi.fn(async () => gpu) }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetModules()
})

function host() {
  const elements = new Map<string, any>()
  function querySelector(selector: string) {
    if (!elements.has(selector)) elements.set(selector, { querySelector })
    return elements.get(selector)
  }
  const events = new EventTarget()
  vi.stubGlobal('document', Object.assign(events, { querySelector }))
  vi.stubGlobal('window', Object.assign(events, { setInterval: vi.fn() }))
  vi.stubGlobal('requestAnimationFrame', vi.fn())
  return querySelector
}

test('first failure, retry, polling, retained view, recovery and reset use the same store', async () => {
  const element = host()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  let file = '{'
  vi.stubGlobal('fetch', vi.fn(async () => new Response(file)))
  await import('../src/main')
  await vi.waitFor(() => expect(error).toHaveBeenCalledOnce())
  expect(element('#error-panel').hidden).toBe(false)
  expect(element('button').hidden).toBe(false)
  expect(gpu.replace).not.toHaveBeenCalled()
  file = JSON.stringify(source)
  await element('button').onclick()
  expect(element('#error-panel').hidden).toBe(true)
  expect(Object.isFrozen(gpu.replace.mock.calls[0][0].entities)).toBe(true)
  const [poll, interval] = vi.mocked(window.setInterval).mock.calls[0]
  expect(interval).toBe(1000)
  async function tick() {
    if (typeof poll !== 'function') throw Error('missing poll')
    poll()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  const frame = vi.mocked(requestAnimationFrame).mock.calls[0][0]
  frame(performance.now())
  const view = gpu.draw.mock.calls[0][0]
  file = JSON.stringify({ ...source, entities: [{ ...source.entities[0], scale: [1,0,1] }] })
  await tick()
  expect(element('pre').textContent).toContain('$.entities[0].scale[1]')
  expect(element('button').hidden).toBe(true)
  expect(gpu.replace).toHaveBeenCalledOnce()
  file = JSON.stringify({ ...source, meta: { name: '新版' }, camera: { ...source.camera, position: [9,8,7] } })
  await tick()
  await tick()
  expect(gpu.replace).toHaveBeenCalledTimes(2)
  expect(element('#world-name').textContent).toBe('新版')
  expect(element('#error-panel').hidden).toBe(true)
  frame(performance.now())
  expect(gpu.draw.mock.lastCall?.[0]).toBe(view)
  window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyR' }))
  frame(performance.now())
  expect(gpu.draw.mock.lastCall?.[0].position).toEqual([9,8,7])
})

test('WebGPU startup rejection displays guidance', async () => {
  const element = host()
  const { renderer } = await import('../src/engine/renderer')
  vi.mocked(renderer).mockRejectedValueOnce(Error('unavailable'))
  await import('../src/main')
  await vi.waitFor(() => expect(element('#status-message').textContent).toContain('无法启动 WebGPU'))
})

test('disk conflict stays paused after undo and failed reload until explicit success', async () => {
  const element = host()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const edit = await import('../src/edit')
  const create = vi.spyOn(edit, 'createWorldStore')
  let file = JSON.stringify(source)
  vi.stubGlobal('fetch', vi.fn(async () => new Response(file)))
  await import('../src/main')
  await vi.waitFor(() => expect(create).toHaveBeenCalledOnce())
  const store = create.mock.results[0].value as import('../src/edit').WorldStore
  const poll = vi.mocked(window.setInterval).mock.calls[0][0]
  async function change(text: string) {
    file = text
    if (typeof poll !== 'function') throw Error('missing poll')
    poll()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  const notice = element('#hot-reload-notice')
  const load = element('#btn-reload-disk')
  store.dispatch({ type: 'meta.setName', name: '编辑中' })
  await change('{')
  expect(notice.hidden).toBe(false)
  expect(store.getSnapshot().meta.name).toBe('编辑中')
  load.onclick()
  expect(notice.hidden).toBe(false)
  expect(store.undo()).toBe(true)
  expect(store.isDirty()).toBe(false)
  await change(JSON.stringify({ ...source, meta: { name: '最新磁盘' } }))
  expect(store.getSnapshot().meta.name).toBe(source.meta.name)
  load.onclick()
  expect(store.getSnapshot().meta.name).toBe('最新磁盘')
  expect(notice.hidden).toBe(true)
  expect(store.canRedo()).toBe(false)
})
