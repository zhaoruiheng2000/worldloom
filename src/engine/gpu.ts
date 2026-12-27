export async function init(canvas:HTMLCanvasElement) {
  const adapter = await navigator.gpu?.requestAdapter()
  const context = canvas.getContext('webgpu')
  if (!adapter || !context) throw Error('无法获取图形适配器或画布')
  const device = await adapter.requestDevice()
  const format = navigator.gpu.getPreferredCanvasFormat()
  context.configure({device,format,alphaMode:'opaque'})
  return {device,context,format}
}
