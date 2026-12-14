import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type RootState } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'
import * as T from 'three'
import { input } from './input'
import { lab } from './lab'

type Props = { mobile: boolean; low: boolean }

// RG velocity (cells/second), B divergence, A pressure. The two targets
// alternate after every step, including each Jacobi iteration.
const simulation = /* glsl */ `
  varying vec2 coord;
  uniform sampler2D field;
  uniform vec2 cell, pointer, impulse;
  uniform float dt;
  uniform int stage;
  void main() {
    if (stage == 0) { gl_FragColor = vec4(0.0); return; }
    vec4 c = texture2D(field, coord);
    if (stage == 1) {
      vec2 v = texture2D(field, coord - c.xy * cell * dt).xy * exp(-2.8 * dt);
      vec2 d = (coord - pointer) / cell * cell.y;
      v += impulse * exp(-dot(d,d) * 420.0);
      gl_FragColor = vec4(v, 0.0, c.w * 0.65);
      return;
    }
    vec4 l = texture2D(field, coord - vec2(cell.x, 0.0));
    vec4 r = texture2D(field, coord + vec2(cell.x, 0.0));
    vec4 b = texture2D(field, coord - vec2(0.0, cell.y));
    vec4 t = texture2D(field, coord + vec2(0.0, cell.y));
    if (stage == 2) c.z = 0.5 * (r.x - l.x + t.y - b.y);
    if (stage == 3) c.w = 0.25 * (l.w + r.w + b.w + t.w - c.z);
    if (stage == 4) {
      c.xy -= 0.5 * vec2(r.w - l.w, t.w - b.w);
      c.xy *= step(cell, min(coord, 1.0 - coord));
    }
    gl_FragColor = c;
  }
`

function FluidCursor(low: boolean) {
  const target = () =>
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
    })
  let front = target(),
    back = target()
  const uniforms = {
    field: new T.Uniform(front.texture),
    cell: new T.Uniform(new T.Vector2(1, 1)),
    pointer: new T.Uniform(new T.Vector2()),
    impulse: new T.Uniform(new T.Vector2()),
    dt: new T.Uniform(0),
    stage: new T.Uniform(0),
  }
  const camera = new T.OrthographicCamera()
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      vertexShader: `varying vec2 coord;
      void main() { coord = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: simulation,
    }),
  )
  quad.frustumCulled = false
  function pass(gl: T.WebGLRenderer, stage: number) {
    uniforms.stage.value = stage
    uniforms.field.value = front.texture
    gl.setRenderTarget(back)
    gl.render(quad, camera)
    const swap = front
    front = back
    back = swap
  }
  let idle = 0
  return {
    step(gl: T.WebGLRenderer, aspect: number, dt: number) {
      const h = low ? 64 : 112
      const w = Math.max(32, Math.min(320, Math.round(h * aspect)))
      const reset = front.width !== w || front.height !== h
      const pointer = uniforms.pointer.value
      const impulse = uniforms.impulse.value
      impulse.copy(pointer)
      pointer.set(input.x * 0.5 + 0.5, input.y * 0.5 + 0.5)
      impulse
        .sub(pointer)
        .divide(uniforms.cell.value)
        .multiplyScalar(-3)
        .clampLength(0, h * 0.25)
      if (reset || impulse.lengthSq() > 0.00001) idle = 0
      if (idle > 2.5) return front.texture
      idle += dt
      const previous = gl.getRenderTarget()
      try {
        if (reset) {
          front.setSize(w, h)
          back.setSize(w, h)
          uniforms.cell.value.set(1 / w, 1 / h)
          impulse.set(0, 0)
          pass(gl, 0)
        }
        uniforms.dt.value = Math.min(dt, 0.04)
        pass(gl, 1)
        pass(gl, 2)
        for (let i = 0; i < (low ? 4 : 10); i++) pass(gl, 3)
        pass(gl, 4)
      } finally {
        gl.setRenderTarget(previous)
      }
      return front.texture
    },
    dispose() {
      front.dispose()
      back.dispose()
      quad.geometry.dispose()
      quad.material.dispose()
    },
  }
}

const optics = /* glsl */ `
  uniform float travel, crossing, detailMix, strength;
  #ifdef FLUID
    uniform sampler2D flow;
    uniform float flowScale;
  #endif
  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    vec2 radial = uv - 0.5;
    float radius = length(radial * vec2(aspect, 1.0));
    float pulse = 4.0 * detailMix * (1.0 - detailMix);
    float wave = pulse * exp(-55.0 * pow(abs(radius - detailMix * 0.85), 2.0));
    vec2 at = uv - radial * (0.024 * wave + 0.009 * detailMix);
    float glow = 0.0;
    #ifdef FLUID
      vec2 v = texture2D(flow, uv).xy * flowScale * strength;
      at -= v * vec2(1.0 / aspect, 1.0) * 0.032;
      glow = min(length(v), 0.6);
    #endif
    float z = -getViewZ(depth);
    float coc = crossing * smoothstep(2.0, 24.0, abs(z - 13.0)) + pulse * 0.7;
    vec2 blur = texelSize * (3.2 * coc);
    vec2 streak = radial * travel * 0.012;
    vec2 fringe = radial * (0.00018 * strength + 0.0006 * travel + 0.001 * wave);
    vec3 color = texture2D(inputBuffer, at).rgb;
    color.r = texture2D(inputBuffer, at + fringe).r;
    color.b = texture2D(inputBuffer, at - fringe).b;
    if (coc + travel > 0.002) {
      vec2 a = streak + blur;
      vec2 b = streak * 0.45 + vec2(-blur.x, blur.y);
      color = (color * 2.0 + texture2D(inputBuffer, at+a).rgb + texture2D(inputBuffer, at-a).rgb
        + texture2D(inputBuffer, at+b).rgb + texture2D(inputBuffer, at-b).rgb) / 6.0;
    }
    color *= 1.0 - detailMix * smoothstep(0.18, 0.9, radius) * 0.22;
    color += mix(vec3(.38,.12,.95),vec3(.14,.92,1.),smoothstep(.005,.16,glow)) * (glow * 0.65 + wave * 0.046);
    outputColor = vec4(color, inputColor.a);
  }
`

export function Effects({ mobile, low }: Props) {
  const fx = useMemo(() => {
    const fluid = mobile ? null : FluidCursor(low)
    const uniforms = {
      travel: new T.Uniform(0),
      crossing: new T.Uniform(0),
      detailMix: new T.Uniform(0),
      strength: new T.Uniform(0),
      flow: new T.Uniform<T.Texture | null>(null),
      flowScale: new T.Uniform(1 / (low ? 64 : 112)),
    }
    const effect = new Effect('Travel', optics, {
      attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
      blendFunction: BlendFunction.NORMAL,
      defines: new Map(fluid ? [['FLUID', '1']] : []),
      uniforms: new Map<string, T.Uniform>(Object.entries(uniforms)),
    })
    function update({ gl, size }: RootState, dt: number) {
      const { speed, detail, progress, intro } = lab.getState()
      uniforms.travel.value = T.MathUtils.damp(uniforms.travel.value, speed, 10, dt)
      uniforms.crossing.value =
        Math.sin(progress * Math.PI) ** 4 * Math.min(1, uniforms.travel.value * 4)
      uniforms.detailMix.value = T.MathUtils.damp(
        uniforms.detailMix.value,
        detail === null ? 0 : 1,
        6,
        dt,
      )
      uniforms.strength.value = intro * (0.3 + 0.7 * T.MathUtils.smoothstep(progress, 0, 1))
      if (fluid) uniforms.flow.value = fluid.step(gl, size.width / size.height, dt)
    }
    return { fluid, effect, update }
  }, [mobile, low])
  useEffect(
    () => () => {
      fx.fluid?.dispose()
      fx.effect.dispose()
    },
    [fx],
  )
  useFrame(fx.update)
  return (
    <EffectComposer multisampling={0}>
      <primitive object={fx.effect} />
      <Bloom
        mipmapBlur
        levels={mobile || low ? 3 : 6}
        intensity={low ? 0.16 : 0.25}
        luminanceThreshold={0.91}
        luminanceSmoothing={0.24}
      />
      <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.033} />
      <Vignette offset={0.32} darkness={0.36} />
    </EffectComposer>
  )
}

const dustVertex = /* glsl */ `
  uniform float elapsed, pixelRatio, density, screenAspect;
  uniform vec2 pointer;
  varying float brightness, soft;
  // Analytic curl of a vector potential built from three bands of wave noise.
  vec3 curl(vec3 p, vec3 k, vec3 axis, float phase) {
    return cross(k, axis) * cos(dot(p, k) + phase);
  }
  void main() {
    float seed = fract(sin(dot(position, vec3(7.3, 17.1, 5.6))) * 4375.2);
    soft = step(0.78, seed);
    vec3 p = position * 0.38;
    float t = elapsed * 0.19;
    vec3 drift = curl(p, vec3(0.7, 0.4, -0.2), vec3(0,1,0), t)
      + 0.38 * curl(p, vec3(-0.6, 1.3, 0.8), vec3(1,0,0), -1.37*t)
      + 0.12 * curl(p, vec3(2.2, -0.7, 1.8), vec3(0,0,1), 2.1*t);
    vec4 view = modelViewMatrix * vec4(position + drift, 1.0);
    float z = -view.z;
    gl_Position = projectionMatrix * view;
    vec2 scale = vec2(screenAspect, 1.0);
    vec2 delta = (gl_Position.xy / max(0.01, gl_Position.w) - pointer) * scale;
    float d = length(delta);
    gl_Position.xy += delta / max(d, 0.012) * (1.0 - smoothstep(0.0, 0.32, d)) * 0.105 * gl_Position.w / scale;
    float sparkle = fract(seed * 37.7);
    float twinkle = 0.72 + 0.28 * sin(elapsed * (0.45 + seed) + seed * 121.0);
    float fade = smoothstep(1.5, 6.0, z) * (1.0 - smoothstep(24.0, 61.0, z));
    brightness = fade * twinkle * (0.04 + 0.28 * pow(sparkle, 5.0));
    brightness *= smoothstep(seed - 0.05, seed + 0.05, density) * mix(1.0, 0.29, soft);
    brightness *= smoothstep(0.0, 0.4, density);
    gl_PointSize = pixelRatio * (1.25 + sparkle) * mix(1.0, 3.4, soft) * clamp(20.0 / max(z, 1.0), 0.65, 1.8);
  }
`

const dustFragment = /* glsl */ `
  varying float brightness, soft;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    float shape = mix(1.0 - smoothstep(0.1, 1.0, r), exp(-5.0 * r), soft);
    gl_FragColor = vec4(0.69, 0.84, 1.0, shape * brightness);
  }
`

export function Particles({ mobile, low }: Props) {
  const positions = useMemo(() => {
    const data = new Float32Array(22000 * 3)
    let seed = 1831
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < data.length; i += 3) {
      data[i] = (random() - 0.5) * 84
      data[i + 1] = 9 + (random() - 0.5) * 48
      data[i + 2] = 40 - random() * 252
    }
    return data
  }, [])
  const material = useRef<T.ShaderMaterial>(null)
  const initial = useMemo(
    () => ({
      elapsed: new T.Uniform(0),
      pixelRatio: new T.Uniform(1),
      density: new T.Uniform(0),
      pointer: new T.Uniform(new T.Vector2()),
      screenAspect: new T.Uniform(1),
    }),
    [],
  )
  useFrame(({ size, viewport }, dt) => {
    if (!material.current) return
    const { uniforms } = material.current
    const { intro, progress, detail } = lab.getState()
    uniforms.elapsed.value += dt
    uniforms.pointer.value.set(input.x, input.y)
    uniforms.screenAspect.value = size.width / size.height
    uniforms.pixelRatio.value = Math.min(viewport.dpr, mobile || low ? 1.4 : 2)
    const density = intro * (0.19 + 0.81 * T.MathUtils.smoothstep(progress, 0, 1.3))
    uniforms.density.value = T.MathUtils.damp(
      uniforms.density.value,
      detail === null ? density : density * 0.35,
      5,
      dt,
    )
  })
  return (
    <points>
      <bufferGeometry drawRange={{ start: 0, count: mobile ? 2200 : low ? 8400 : 22000 }}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={initial}
        vertexShader={dustVertex}
        fragmentShader={dustFragment}
        transparent
        depthWrite={false}
        blending={T.AdditiveBlending}
      />
    </points>
  )
}
