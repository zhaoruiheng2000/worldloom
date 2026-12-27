struct Frame {
  vp: mat4x4f,
  eye: vec4f,
  top: vec4f,
  bottom: vec4f,
  ambient: vec4f,
  sun: vec4f,
  direction: vec4f,
  fog: vec4f,
  shadowVP: mat4x4f,
}
@group(0) @binding(0) var<uniform> frame: Frame;
@group(1) @binding(0) var tex: texture_2d<f32>;
@group(1) @binding(1) var samp: sampler;
@group(2) @binding(0) var shadowMap: texture_depth_2d;
@group(2) @binding(1) var shadowSamp: sampler_comparison;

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
  @location(3) pattern: vec3f,
  @location(4) selected: f32,
}
@vertex fn scene(@builtin(vertex_index) index:u32,@location(0) p:vec3f,@location(1) c:vec3f,
                 @location(2) n:vec3f,@location(3) pattern:vec3f) -> Out {
  let selected = f32(index) >= frame.top.w && f32(index) < frame.bottom.w;
  return Out(frame.vp*vec4f(p,1),c,p,n,pattern,select(0.0,1.0,selected));
}
// Depth-only pass: writes world-space positions from the light's orthographic view.
@vertex fn shadow(@location(0) p:vec3f) -> @builtin(position) vec4f {
  return frame.shadowVP * vec4f(p, 1.0);
}
// 3x3 PCF over the comparison shadow map. textureSampleCompareLevel needs no
// derivatives, so the function is safe under per-fragment control flow.
fn shadowFactor(worldPos: vec3f) -> f32 {
  let light = frame.shadowVP * vec4f(worldPos, 1.0);
  if (light.w <= 0.0) { return 1.0; }
  let ndc = light.xyz / light.w;
  let uv = vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
  let inside = all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0)) && ndc.z >= 0.0 && ndc.z <= 1.0;
  let clampedUv = clamp(uv, vec2f(0.0), vec2f(1.0));
  let depth = clamp(ndc.z - 0.0015, 0.0, 1.0);
  let texel = vec2f(1.0 / 2048.0);
  var sum = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      sum += textureSampleCompareLevel(shadowMap, shadowSamp,
        clampedUv + vec2f(f32(x), f32(y)) * texel, depth);
    }
  }
  return select(1.0, sum / 9.0, inside);
}
fn surface(i: Out, texel: vec3f, visibility: f32) -> vec4f {
  let uv = i.pattern.xy;
  let edge = abs(fract(uv + 0.5) - 0.5);
  let width = max(fwidth(uv), vec2f(0.001));
  let line = smoothstep(vec2f(0.015) - width * 0.5, vec2f(0.015) + width * 0.5, edge);
  var tint = 1.0;
  if (i.pattern.z > 1.5) {
    tint = mix(0.46, 1.0, min(line.x, line.y));
  } else if (i.pattern.z > 0.5) {
    tint = select(1.0, 0.70, fract((floor(uv.x) + floor(uv.y)) * 0.5) > 0.25);
  }
  let N = normalize(i.normal);
  let L = normalize(-frame.direction.xyz);
  let V = normalize(frame.eye.xyz - i.world);
  let H = normalize(L + V);
  let diffuse = max(dot(N, L), 0.0);
  let spec = pow(max(dot(N, H), 0.0), 24.0) * 0.18 * diffuse * visibility;
  let sunlight = frame.sun.rgb * frame.sun.w;
  // Ambient is never shadowed; only the sun's diffuse and specular terms are.
  let light = frame.ambient.rgb * frame.ambient.w + sunlight * (diffuse * visibility + spec);
  let base = i.color * texel * tint;
  let d = frame.fog.w * distance(i.world, frame.eye.xyz);
  let color = srgb(mix(base * light, frame.fog.rgb, 1.0 - exp(-d * d)));
  return mix(color, vec4f(0.05, 1.0, 0.85, 1.0), 0.55 * i.selected);
}
@fragment fn shade(i: Out) -> @location(0) vec4f {
  let N = normalize(i.normal);
  let visibility = shadowFactor(i.world + N * 0.03);
  let texel = textureSample(tex, samp, i.pattern.xy).rgb;
  return surface(i, texel, visibility);
}
// Used only if the device cannot create the shadow pipeline; textures and
// lighting keep working and shadows are simply disabled.
@fragment fn shadePlain(i: Out) -> @location(0) vec4f {
  let texel = textureSample(tex, samp, i.pattern.xy).rgb;
  return surface(i, texel, 1.0);
}
