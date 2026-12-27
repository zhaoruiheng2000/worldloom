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
