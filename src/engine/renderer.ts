import { init } from './gpu'
import { resolveAssetUrl } from '../assets/url'
import { vertices, stride, linear } from './mesh'
import { normalize, perspective, lookAt, mul, ortho } from './math'
import { drawRuns, vertexRanges, type DrawRun, type VertexRange } from './runs'
import { worldBounds, boundingSphere, type AABB } from './bounds'
import { textureStore } from './textures'
import type { World, Vec } from '../world/types'
import code from './shaders/world.wgsl?raw'

const SHADOW_SIZE = 2048

export async function renderer(canvas: HTMLCanvasElement,
  resolve: (ref: string) => string = ref => resolveAssetUrl(ref, document.baseURI)) {
  const {device,context,format} = await init(canvas)
  const module = device.createShaderModule({code})
  const vertexBufferLayout = () => ({
    arrayStride: stride * 4,
    attributes: [0, 1, 2, 3].map(shaderLocation => ({
      shaderLocation, offset: 12 * shaderLocation, format: 'float32x3' as const,
    })),
  })
  const sceneDescriptor = (fragmentEntry: string): GPURenderPipelineDescriptor => ({
    layout: 'auto',
    vertex: { module, entryPoint: 'scene', buffers: [vertexBufferLayout()] },
    fragment: { module, entryPoint: fragmentEntry, targets: [{ format }] },
    primitive: { cullMode: 'back' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  })
  const sky = await device.createRenderPipelineAsync({
    layout: 'auto', vertex: { module, entryPoint: 'sky' },
    fragment: { module, entryPoint: 'gradient', targets: [{ format }] },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' },
  })

  // Shadow resources are best-effort: if a device rejects depth sampling, the
  // app falls back to the same shader without shadows and stays usable.
  let shadowOk = true
  let pipeline: GPURenderPipeline
  let shadowPipeline: GPURenderPipeline | undefined
  let shadowView: GPUTextureView | undefined
  let shadowPassGroup: GPUBindGroup | undefined
  let sceneShadowGroup: GPUBindGroup | undefined
  try {
    shadowPipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: {
        module, entryPoint: 'shadow',
        buffers: [{ arrayStride: stride * 4, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }],
      },
      primitive: { cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
    })
    const shadowTexture = device.createTexture({
      size: [SHADOW_SIZE, SHADOW_SIZE], format: 'depth32float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    })
    shadowView = shadowTexture.createView()
    const compareSampler = device.createSampler({
      compare: 'less', magFilter: 'linear', minFilter: 'linear',
      addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge',
    })
    const shadowed = await device.createRenderPipelineAsync(sceneDescriptor('shade'))
    const sceneShadowLayout = shadowed.getBindGroupLayout(2)
    if (!sceneShadowLayout) throw Error('着色器未生成阴影绑定组')
    sceneShadowGroup = device.createBindGroup({
      layout: sceneShadowLayout,
      entries: [
        { binding: 0, resource: shadowView },
        { binding: 1, resource: compareSampler },
      ],
    })
    pipeline = shadowed
  } catch (error) {
    shadowOk = false
    shadowPipeline = undefined
    sceneShadowGroup = undefined
    console.warn('阴影不可用，已降级为无阴影渲染', error)
    pipeline = await device.createRenderPipelineAsync(sceneDescriptor('shadePlain'))
  }

  // vp, eye, selection(top/bottom), lighting (6 vec4s) and shadowVP at the end.
  const frame = new Float32Array(60)
  const uniform = device.createBuffer({ size: frame.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniform } }] })
  const skyGroup = device.createBindGroup({ layout: sky.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniform } }] })
  if (shadowOk && shadowPipeline) {
    shadowPassGroup = device.createBindGroup({ layout: shadowPipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: uniform } }] })
  }
  const textures = textureStore(device, pipeline.getBindGroupLayout(1), resolve)

  let buffer: GPUBuffer | undefined
  let depth: GPUTexture | undefined
  let count = 0
  let ranges = new Map<string, VertexRange>()
  let runs: DrawRun[] = []

  function replace(world:World) {
    ranges = vertexRanges(world.entities)
    runs = drawRuns(world.entities)
    const data = vertices(world.entities)
    const next = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST })
    device.queue.writeBuffer(next, 0, data)
    buffer?.destroy()
    buffer = next
    count = data.length / stride
    const { ambient, sun } = world.lighting
    const sunDirection = normalize(sun.direction)
    frame.set([
      ...linear(world.sky.topColor), 0, ...linear(world.sky.bottomColor), 0,
      ...linear(ambient.color), ambient.intensity, ...linear(sun.color), sun.intensity,
      ...sunDirection, 0,
      ...linear(world.fog?.color ?? [0, 0, 0]), world.fog?.density ?? 0,
    ], 20)

    if (shadowOk && shadowPipeline && shadowPassGroup && shadowView) {
      const bounds = worldBounds(world.entities)
      if (bounds) {
        const { center, radius } = boundingSphere(bounds)
        const R = Math.max(radius, 1)
        const lightPosition: Vec = [
          center[0] - sunDirection[0] * (2 * R + 10),
          center[1] - sunDirection[1] * (2 * R + 10),
          center[2] - sunDirection[2] * (2 * R + 10),
        ]
        const half = 1.1 * R + 2
        const near = 0.1
        const far = 4 * R + 40
        const shadowVP = mul(ortho(-half, half, -half, half, near, far), lookAt(lightPosition, center))
        frame.set(shadowVP, 44)
        device.queue.writeBuffer(uniform, 0, frame)
        const encoder = device.createCommandEncoder()
        const pass = encoder.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            view: shadowView, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store',
          },
        })
        pass.setPipeline(shadowPipeline)
        pass.setBindGroup(0, shadowPassGroup)
        pass.setVertexBuffer(0, buffer)
        pass.draw(count)
        pass.end()
        device.queue.submit([encoder.finish()])
      }
    }
  }

  function draw(c:World['camera'], selectedId?: string) {
    const range = selectedId && ranges.get(selectedId)
    frame[23] = range ? range[0] : 0
    frame[27] = range ? range[1] : 0
    const ratio = Math.min(devicePixelRatio, 2, device.limits.maxTextureDimension2D / Math.max(canvas.clientWidth, canvas.clientHeight))
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio))
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (!depth || width !== canvas.width || height !== canvas.height) {
      canvas.width = width
      canvas.height = height
      depth?.destroy()
      depth = device.createTexture({ size: [width, height], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT })
    }
    const vp = mul(perspective(c.fovDegrees, width / height, c.near, c.far), lookAt(c.position, c.target))
    frame.set(vp)
    frame.set(c.position, 16)
    device.queue.writeBuffer(uniform, 0, frame)
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
      depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' },
    })
    pass.setPipeline(sky)
    pass.setBindGroup(0, skyGroup)
    pass.draw(3)
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    if (sceneShadowGroup) pass.setBindGroup(2, sceneShadowGroup)
    if (buffer) pass.setVertexBuffer(0, buffer)
    for (const run of runs) {
      pass.setBindGroup(1, textures.group(run.texture))
      pass.draw(run.count, 1, run.firstVertex, 0)
    }
    pass.end()
    device.queue.submit([encoder.finish()])
  }
  return { replace, draw }
}
