struct Frame {
  vp: mat4x4f,
  eye: vec4f,
  top: vec4f,
  bottom: vec4f,
  ambient: vec4f,
  sun: vec4f,
  direction: vec4f,
  fog: vec4f,
}
@group(0) @binding(0) var<uniform> frame: Frame;

fn srgb(rgb:vec3f) -> vec4f {
  let c = saturate(rgb);
  return vec4f(select(1.055*pow(c,vec3f(1.0/2.4))-0.055,12.92*c,c<=vec3f(0.0031308)),1);
}
struct Sky {
  @builtin(position) pos: vec4f,
  @location(0) height: f32,
}
@vertex fn sky(@builtin(vertex_index) i:u32) -> Sky {
  let p = array(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3))[i];
  return Sky(vec4f(p,1,1),p.y*0.5+0.5);
}
@fragment fn gradient(i:Sky) -> @location(0) vec4f {
  return srgb(mix(frame.bottom.rgb,frame.top.rgb,smoothstep(0.25,1.1,i.height)));
}
struct Out {
  @builtin(position) pos: vec4f,
  @location(0) color: vec3f,
  @location(1) world: vec3f,
  @location(2) normal: vec3f,
  @location(4) selected: f32,
  @location(3) pattern: vec3f,
}
@vertex fn scene(@builtin(vertex_index) index:u32,@location(0) p:vec3f,@location(1) c:vec3f,
                 @location(2) n:vec3f,@location(3) pattern:vec3f) -> Out {
  let selected = f32(index) >= frame.top.w && f32(index) < frame.bottom.w;
  return Out(frame.vp*vec4f(p,1),c,p,n,select(0.0,1.0,selected),pattern);
}
@fragment fn shade(i:Out) -> @location(0) vec4f {
  let uv = i.pattern.xy;
  let edge = abs(fract(uv+0.5)-0.5);
  let width = max(fwidth(uv),vec2f(0.001));
  let line = smoothstep(vec2f(0.015)-width*0.5,vec2f(0.015)+width*0.5,edge);
  var tint = 1.0;
  if (i.pattern.z > 1.5) {
    tint = mix(0.46,1.0,min(line.x,line.y));
  } else if (i.pattern.z > 0.5) {
    tint = select(1.0,0.70,fract((floor(uv.x)+floor(uv.y))*0.5)>0.25);
  }
  let diffuse = max(dot(normalize(i.normal),-frame.direction.xyz),0.0);
  let light = frame.ambient.rgb*frame.ambient.w + frame.sun.rgb*frame.sun.w*diffuse;
  let d = frame.fog.w*distance(i.world,frame.eye.xyz);
  let color = srgb(mix(i.color*tint*light,frame.fog.rgb,1.0-exp(-d*d)));
  return mix(color,vec4f(0.05,1.0,0.85,1.0),0.55*i.selected);
}
