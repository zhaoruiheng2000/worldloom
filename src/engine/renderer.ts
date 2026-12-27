import {init} from './gpu'
import {vertices,stride,linear,meshes} from './mesh'
import {normalize,perspective,lookAt,mul} from './math'
import type {World} from '../world/types'
import code from './shaders/world.wgsl?raw'

export async function renderer(canvas:HTMLCanvasElement) {
  const {device,context,format} = await init(canvas)
  const module = device.createShaderModule({code})
  const pipeline = await device.createRenderPipelineAsync({
    layout:'auto', vertex:{module,entryPoint:'scene',buffers:[{
      arrayStride:stride*4,attributes:[0,1,2,3].map(shaderLocation=>({
        shaderLocation,offset:12*shaderLocation,format:'float32x3' as const
      }))
    }]},
    fragment:{module,entryPoint:'shade',targets:[{format}]},
    primitive:{cullMode:'back'},
    depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}
  })
  const sky=await device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'sky'},
    fragment:{module,entryPoint:'gradient',targets:[{format}]},
    depthStencil:{format:'depth24plus',depthWriteEnabled:false,depthCompare:'always'}
  })
  // mat4 + seven vec4s, matching Frame in world.wgsl
  const frame=new Float32Array(16+7*4)
  const uniform = device.createBuffer({size:frame.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const group = device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:[{binding:0,resource:{buffer:uniform}}]})
  const skyGroup=device.createBindGroup({layout:sky.getBindGroupLayout(0),
    entries:[{binding:0,resource:{buffer:uniform}}]})
  let buffer:GPUBuffer, depth:GPUTexture, count=0

  const ranges = new Map<string, [number, number]>()
  function replace(world:World) {
    // Use spare uniform components for the selected vertex interval [start, end).
    ranges.clear()
    let start = 0
    for (const entity of world.entities) {
      const end = start + meshes[entity.primitive].length
      ranges.set(entity.id, [start, end])
      start = end
    }
    const data = vertices(world.entities)
    const next = device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})
    device.queue.writeBuffer(next,0,data)
    buffer?.destroy()
    buffer=next
    count=data.length/stride
    const {ambient,sun}=world.lighting
    frame.set([...linear(world.sky.topColor),0,...linear(world.sky.bottomColor),0,
      ...linear(ambient.color),ambient.intensity,...linear(sun.color),sun.intensity,
      ...normalize(sun.direction),0,...linear(world.fog?.color ?? [0,0,0]),world.fog?.density ?? 0],20)
  }

  function draw(c:World['camera'], selectedId?: string) {
    const range = selectedId && ranges.get(selectedId)
    frame[23] = range ? range[0] : 0
    frame[27] = range ? range[1] : 0
    const ratio=Math.min(devicePixelRatio,2,device.limits.maxTextureDimension2D/Math.max(canvas.clientWidth,canvas.clientHeight))
    const width=Math.max(1,Math.round(canvas.clientWidth*ratio)),height=Math.max(1,Math.round(canvas.clientHeight*ratio))
    if(!depth || width!==canvas.width || height!==canvas.height) {
      canvas.width=width
      canvas.height=height
      depth?.destroy()
      depth=device.createTexture({size:[width,height],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT})
    }
    const vp=mul(perspective(c.fovDegrees,width/height,c.near,c.far),lookAt(c.position,c.target))
    frame.set(vp)
    frame.set(c.position,16)
    device.queue.writeBuffer(uniform,0,frame)
    const encoder=device.createCommandEncoder()
    const pass=encoder.beginRenderPass({
      colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}],
      depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}
    })
    pass.setPipeline(sky)
    pass.setBindGroup(0,skyGroup)
    pass.draw(3)
    pass.setPipeline(pipeline)
    pass.setBindGroup(0,group)
    pass.setVertexBuffer(0,buffer)
    pass.draw(count)
    pass.end()
    device.queue.submit([encoder.finish()])
  }
  return {replace,draw}
}
