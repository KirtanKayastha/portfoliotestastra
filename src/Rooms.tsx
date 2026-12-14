import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshTransmissionMaterial } from '@react-three/drei'
import * as T from 'three'
import { jobs, projects, skills } from './data.js'
import { input } from './input'
import { lab } from './lab'

const tau = 2 * Math.PI
const smooth = T.MathUtils.smoothstep
const ice = new T.Color('#abddee').multiplyScalar(1.35)
const gold = new T.Color('#ffca8b').multiplyScalar(1.4)
const entries = Object.values(skills).flatMap((list, ring) =>
  list.map((name, index) => ({ name, ring, angle: (tau * index) / list.length })),
)
const names = entries.map((e) => e.name)
type XYZ = [number, number, number]

// Each range owns its materials. Fade before culling so reverse travel is continuous.
function Range({
  from,
  to,
  plane,
  children,
}: {
  from: number
  to: number
  plane?: number
  children: ReactNode
}) {
  const group = useRef<T.Group>(null!)
  const materials = useRef(new Map<T.Material, number>())
  useLayoutEffect(() => {
    const list = materials.current
    group.current.traverse((object) => {
      const m = (object as T.Mesh).material
      if (m instanceof T.Material && !list.has(m)) list.set(m, m.opacity)
    })
    return () => {
      list.forEach((opacity, m) => {
        m.opacity = opacity
      })
      list.clear()
    }
  })
  useFrame(({ camera }) => {
    const p = lab.getState().progress
    const proximity = plane === undefined ? 1 : smooth(camera.position.z - plane, 1.5, 2.5)
    const alpha = proximity * smooth(p, from, from + 0.28) * (1 - smooth(p, to - 0.32, to))
    group.current.visible = alpha > 0
    if (!alpha) return
    materials.current.forEach((opacity, m) => {
      m.opacity = alpha * opacity
      if (m instanceof T.ShaderMaterial && m.uniforms.fade) m.uniforms.fade.value = m.opacity
    })
  })
  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  )
}

type Part = [position: XYZ, scale: XYZ, yaw?: number, color?: T.ColorRepresentation]
function Batch({
  parts,
  children,
  glow = false,
  opacity = 1,
}: {
  parts: Part[]
  children?: ReactNode
  glow?: boolean
  opacity?: number
}) {
  const mesh = useRef<T.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const obj = new T.Object3D(),
      tint = new T.Color()
    parts.forEach(([pos, scale, yaw = 0, color = ice], i) => {
      obj.position.set(...pos)
      obj.rotation.y = yaw
      obj.scale.set(...scale)
      obj.updateMatrix()
      mesh.current.setMatrixAt(i, obj.matrix)
      mesh.current.setColorAt(i, tint.set(color))
    })
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [parts])
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, parts.length]}>
      {children ?? <boxGeometry />}
      {glow ? (
        <meshBasicMaterial
          transparent
          opacity={opacity}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      ) : (
        <meshStandardMaterial
          transparent
          opacity={opacity}
          depthWrite={opacity === 1}
          metalness={0.48}
          roughness={0.32}
          emissive="#13243d"
          emissiveIntensity={0.5}
        />
      )}
    </instancedMesh>
  )
}

const vertex = `
  varying vec2 v;
  void main(){
    v = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`
const haze = `
  varying vec2 v;
  uniform float fade;
  uniform vec3 tint;
  void main(){
    float d = length(v-.5)*2.;
    gl_FragColor = vec4(tint, fade*pow(max(0.,1.-d*d),4.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function Pool({ position, size, color = ice }: { position: XYZ; size: number; color?: T.Color }) {
  return (
    <mesh position={position} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        transparent
        opacity={0.23}
        depthWrite={false}
        blending={T.AdditiveBlending}
        uniforms={{ fade: { value: 0 }, tint: { value: color } }}
        vertexShader={vertex}
        fragmentShader={haze}
      />
    </mesh>
  )
}

function Passage({
  start,
  length,
  count,
  timeline = false,
}: {
  start: number
  length: number
  count: number
  timeline?: boolean
}) {
  const arch = useMemo(() => {
    const path = new T.CurvePath<T.Vector3>()
    const points = Array.from(
      { length: 33 },
      (_, i) => new T.Vector3(-Math.cos((i * Math.PI) / 32), 1.8 + Math.sin((i * Math.PI) / 32), 0),
    )
    path.add(new T.LineCurve3(new T.Vector3(-1, 0, 0), points[0]))
    path.add(new T.CatmullRomCurve3(points))
    path.add(new T.LineCurve3(points[32], new T.Vector3(1, 0, 0)))
    return path
  }, [])
  const ribs: Part[] = [],
    seams: Part[] = [],
    walls: Part[] = [],
    rails: Part[] = []
  const step = length / count
  for (let i = 0; i <= count; i++) {
    const z = -i * step
    const r = timeline ? 4.8 : 2.6 + 1.6 * smooth(i, 0, 3)
    ribs.push([[0, 0, z], [r, r, 5], 0, '#547398'])
    seams.push([[0, 0, z + 0.16], [r, r, 3], 0, timeline && i % 3 === 0 ? gold : ice])
    for (const s of [-1, 1]) {
      if (i < count) {
        const side = s * (timeline ? 5 : 4.4)
        walls.push([
          [side, 4.8, z - step / 2],
          [0.25, 7.2, step - 0.05],
          0,
          i % 2 ? '#21385b' : '#142641',
        ])
        rails.push(
          [[side, 0.6, z - step / 2], [0.48, 1.2, step - 0.03], 0, '#263644'],
          [[side, 1.22, z - step / 2], [0.6, 0.06, step], 0, '#8e9ba4'],
          [[side, 8.42, z - step / 2], [0.5, 0.16, step], 0, '#526575'],
        )
      }
      rails.push([[s * (r - 0.16), 0.46, z], [0.24, 0.9, 0.52], 0, '#304665'])
      for (let j = 0; j < 5; j++)
        rails.push([[s * (r - 0.09), 1.1 + j * 0.12, z], [0.14, 0.045, 0.34], 0, '#96bdda'])
    }
  }
  const lines: Part[] = []
  for (const s of [-1, 1]) {
    for (const x of [1.87, 2, timeline ? 4.5 : 3.9])
      lines.push([[x * s, 0.025, -length / 2], [0.025, 0.025, length], 0, x === 2 ? '#296889' : ice])
    lines.push([
      [s * 1.5, timeline ? 11.9 : 10, -length / 2],
      [0.09, 0.04, length],
    ])
  }
  return (
    <group position-z={start}>
      <Batch parts={walls} opacity={0.55} />
      <Batch parts={rails} />
      <Batch parts={ribs} opacity={0.69}>
        <tubeGeometry args={[arch, 80, 0.039, 8]} />
      </Batch>
      <Batch parts={seams} glow opacity={0.09}>
        <tubeGeometry args={[arch, 80, 0.061, 8]} />
      </Batch>
      <Batch parts={seams} glow opacity={0.48}>
        <tubeGeometry args={[arch, 80, 0.009, 6]} />
      </Batch>
      <Batch parts={lines} glow opacity={0.43} />
      <mesh position={[0, timeline ? 13.6 : 12, -length / 2]}>
        <boxGeometry args={[11, 0.3, length]} />
        <meshBasicMaterial transparent color="#071225" />
      </mesh>
    </group>
  )
}

function Rotunda({
  z,
  radius,
  warm = false,
  lite,
}: {
  z: number
  radius: number
  warm?: boolean
  lite: boolean
}) {
  const steel: Part[] = [],
    lights: Part[] = [],
    panes: Part[] = []
  const n = lite ? 48 : 80
  const color = warm ? gold : ice
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n,
      x = Math.sin(a),
      y = Math.cos(a)
    const at = (r: number, h: number): XYZ => [x * r, h, y * r]
    lights.push([at(radius * 0.62, 0.035), [0.034, 0.024, i % 5 ? 0.22 : 0.68], a, color])
    steel.push([at(radius - 1, 13.5), [0.36, 0.44, 3.1], a, '#435e82'])
    if (Math.abs(x * radius) < 5.4) continue
    panes.push([
      at(radius, 6.6),
      [((radius * tau) / n) * 0.96, 13.2, 0.16],
      a,
      warm ? '#564561' : '#203966',
    ])
    steel.push([at(radius - 0.32, 6.6), [0.17, 13.2, 0.64], a, '#38577b'])
    const h = 2 + 8 * (0.5 + 0.5 * Math.cos(i * 1.7))
    lights.push([at(radius - 0.66, 12 - h / 2), [0.044, h, 0.04], a, i % 4 ? '#528acd' : color])
    for (let j = 0; j < 4; j++)
      lights.push([at(radius - 0.68, 1 + 0.21 * j), [0.36, 0.04, 0.04], a, color])
  }
  return (
    <group position-z={z}>
      <Batch parts={steel} />
      <Batch parts={panes} opacity={warm ? 0.34 : 0.78} />
      <Batch parts={lights} glow opacity={0.72} />
      {[0.61, 0.64, 0.92, 0.97].map((f, i) => (
        <mesh key={f} rotation-x={Math.PI / 2} position-y={i < 2 ? 0.04 : 12.8 + (i - 2) * 0.48}>
          <torusGeometry args={[radius * f, i < 2 ? 0.017 : 0.067, 6, 96]} />
          <meshBasicMaterial
            transparent
            color={color}
            opacity={0.56}
            depthWrite={false}
            blending={T.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}

const orbits = [2.05, 2.5, 2.93, 3.38, 3.8, 4.28]
function SkillGalaxy({ lite, mobile }: { lite: boolean; mobile: boolean }) {
  const nodes = useRef<T.InstancedMesh>(null!)
  const cores = useRef<T.InstancedMesh>(null!)
  const crystal = useRef<T.Mesh>(null!)
  const hover = useRef('')
  const obj = useMemo(() => new T.Object3D(), [])
  const blue = useMemo(() => new T.Color('#a0dfff'), [])
  const pulls = useRef(new Float32Array(entries.length))
  const direction = useMemo(() => new T.Vector3(), [])
  const visible = lab((s) => s.progress > 1.17 && s.progress < 2.74)
  useFrame(({ clock, camera }, dt) => {
    const { progress, skill } = lab.getState()
    if (hover.current && Math.abs(progress - 2) > 0.44) {
      if (skill === hover.current) lab.setState({ skill: '' })
      hover.current = ''
    }
    if (progress <= 1.15 || progress >= 2.75) return
    const t = clock.elapsedTime
    crystal.current.rotation.set(0.4 + t * 0.12, t * 0.28, 0.7)
    for (let i = 0; i < names.length; i++) {
      const k = entries[i].ring,
        r = orbits[k],
        tilt = 0.46 + k * 0.43
      const a = entries[i].angle + t * (k % 2 ? -0.15 : 0.105) + k
      obj.position.set(
        r * Math.cos(a),
        r * Math.sin(a) * Math.cos(tilt),
        r * Math.sin(a) * Math.sin(tilt),
      )
      const active = skill === names[i]
      const pull = (pulls.current[i] = T.MathUtils.damp(pulls.current[i], active ? 1 : 0, 7, dt))
      obj.position.addScaledVector(camera.getWorldDirection(direction), -pull * 0.84)
      obj.scale.setScalar(0.24 + pull * 0.14)
      obj.updateMatrix()
      nodes.current.setMatrixAt(i, obj.matrix)
      cores.current.setMatrixAt(i, obj.matrix)
      nodes.current.setColorAt(i, k === 5 ? gold : blue)
      cores.current.setColorAt(i, k === 5 ? gold : ice)
    }
    for (const m of [nodes.current, cores.current]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.boundingSphere ??= new T.Sphere(new T.Vector3(), 5)
    }
    crystal.current.scale.lerp(obj.scale.setScalar(skill ? 0.83 : 1), 1 - Math.exp(-5 * dt))
  })
  return (
    <group position={[0, 3.8, -40]} scale={mobile ? 0.61 : 0.8}>
      {orbits.map((r, i) => (
        <mesh key={r} rotation-x={0.46 + i * 0.43}>
          <torusGeometry args={[r, 0.012, 5, 112]} />
          <meshBasicMaterial
            transparent
            opacity={0.44}
            color={i === 5 ? gold : ice}
            depthWrite={false}
            blending={T.AdditiveBlending}
          />
        </mesh>
      ))}
      <instancedMesh
        ref={nodes}
        args={[undefined, undefined, names.length]}
        onPointerMove={(e) => {
          if (e.instanceId == null || Math.abs(lab.getState().progress - 2) > 0.44) return
          e.stopPropagation()
          const skill = names[e.instanceId]
          hover.current = skill
          if (lab.getState().skill !== skill) lab.setState({ skill })
        }}
        onPointerOut={(e) => {
          if (e.instanceId != null && hover.current !== names[e.instanceId]) return
          if (hover.current && lab.getState().skill === hover.current) lab.setState({ skill: '' })
          hover.current = ''
        }}
      >
        <sphereGeometry args={[1, 20, 14]} />
        <meshPhysicalMaterial
          transparent
          opacity={0.51}
          depthWrite={false}
          roughness={0.12}
          clearcoat={1}
          emissive="#156187"
        />
      </instancedMesh>
      <instancedMesh ref={cores} args={[undefined, undefined, names.length]}>
        <icosahedronGeometry args={[0.51, 0]} />
        <meshBasicMaterial transparent />
      </instancedMesh>
      <mesh ref={crystal}>
        <icosahedronGeometry args={[1.21, 1]} />
        <meshBasicMaterial color={ice} transparent wireframe />
      </mesh>
      <mesh>
        <octahedronGeometry args={[0.78]} />
        <meshBasicMaterial transparent color={ice} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.46, 48, 32]} />
        {visible && !lite ? (
          <MeshTransmissionMaterial
            samples={3}
            resolution={256}
            color="#82dfff"
            emissive="#124371"
            transparent
            opacity={0.56}
            roughness={0.12}
            transmission={0.78}
            thickness={1.1}
            ior={1.32}
            depthWrite={false}
          />
        ) : (
          <meshPhysicalMaterial
            color="#82dfff"
            emissive="#124371"
            transparent
            opacity={0.35}
            roughness={0.12}
            depthWrite={false}
          />
        )}
      </mesh>
    </group>
  )
}

function Frame({ width, height, tint = ice }: { width: number; height: number; tint?: T.Color }) {
  const trim: Part[] = [],
    edge: Part[] = []
  const x = width / 2,
    y = height / 2
  for (const s of [-1, 1]) {
    edge.push(
      [[s * x, 0, 0.13], [0.027, height, 0.032], 0, tint],
      [[0, s * y, 0.13], [width, 0.024, 0.032], 0, tint],
    )
    for (const v of [-1, 1]) {
      trim.push([[s * x, v * (y - 0.31), 0], [0.115, 0.64, 0.32], 0, '#6586ab'])
      edge.push([[s * (x - 0.31), v * (y - 0.09), 0.17], [0.38, 0.035, 0.02], 0, tint])
    }
    for (let j = 0; j < 16; j++)
      edge.push([[s * (x + 0.13), (j - 7.5) * 0.085, 0.1], [j % 4 ? 0.05 : 0.16, 0.019, 0.02], 0, tint])
  }
  return (
    <>
      <mesh>
        <boxGeometry args={[width, height, 0.22]} />
        <meshPhysicalMaterial
          transparent
          depthWrite={false}
          opacity={0.46}
          color="#3f7296"
          emissive="#102952"
          roughness={0.14}
          clearcoat={1}
        />
      </mesh>
      <Batch parts={trim} />
      <Batch parts={edge} glow opacity={0.78} />
    </>
  )
}

function TimelineTunnel({ mobile }: { mobile: boolean }) {
  return (
    <>
      <Range from={2.23} to={4.99}>
        <Passage start={-54} length={39} count={13} timeline />
      </Range>
      {jobs.map((job, i) => (
        <Range key={job.org} from={2.46 + i} to={3.49 + i} plane={-64 - 18 * i}>
          <group position={[0, 3, -64 - 18 * i]}>
            <Frame width={mobile ? 3.4 : 7.1} height={mobile ? 5.36 : 4.65} tint={i ? gold : ice} />
            <Pool position={[0, -2.97, 0]} size={7} color={i ? gold : ice} />
          </group>
        </Range>
      ))}
    </>
  )
}

const film = `
  varying vec2 v;
  uniform float time, fade, focus, id;
  uniform vec2 pointer;
  uniform vec3 ink, accent;
  void main(){
    vec2 p = (v-.5)*vec2(1.84,2.) - pointer*.065;
    float t = time*.38 + id*2.3;
    float a = atan(p.y,p.x)+t*.38;
    float r = length(p);
    float wave = r + .095*sin(a*(3.+id)+t) + .045*cos(7.*a-2.*t+r*6.);
    float d = abs(wave-.52);
    float bands = .5+.5*cos(97.*wave-3.*t);
    vec3 c = mix(ink,accent,.5+.5*sin(a*2.+t+wave*5.));
    vec3 rgb = ink*(.055+.22*v.y) + c*(.009/(d+.008)+exp(-7.*d)*(.24+.65*bands));
    rgb += accent*.006/(abs(r-.76)+.012)*step(.25,fract(a*8./6.283185));
    rgb += c*.15*pow(max(0.,cos(p.y*13.+sin(p.x*3.+t)*2.+t)),8.);
    rgb *= .93+.07*sin(v.y*710.-time*4.);
    gl_FragColor = vec4(rgb*(.39+focus*.85),fade*.94);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const inks = [
  ['#124cff', '#45ffca'],
  ['#743bff', '#ffa94d'],
  ['#00aaf7', '#ff5496'],
]
function Artifact({ index }: { index: number }) {
  const group = useRef<T.Group>(null!)
  const shape = useRef<T.Mesh>(null!)
  const shader = useRef<T.ShaderMaterial>(null!)
  const [ink, accent] = inks[index % inks.length]
  const angle = (index * tau) / projects.length
  useFrame(({ clock }, dt) => {
    const { progress, detail } = lab.getState()
    if (progress <= 4.32 || progress >= 5.32) return
    const t = clock.elapsedTime
    const focus = smooth(Math.cos(group.current.parent!.rotation.y + angle), 0.1, 1)
    const u = shader.current.uniforms
    u.time.value = t
    u.focus.value = focus * (detail === index ? 1.28 : 1)
    u.pointer.value.set(input.x, input.y)
    group.current.position.y = 3 + Math.sin(t + angle) * 0.065
    group.current.rotation.y = T.MathUtils.damp(
      group.current.rotation.y,
      angle + focus * input.x * 0.1,
      6,
      dt,
    )
    group.current.rotation.x = T.MathUtils.damp(group.current.rotation.x, -focus * input.y * 0.08, 6, dt)
    shape.current.rotation.set(t * 0.26 + input.y * 0.18, t * 0.38 + input.x * 0.24, 0.52)
    shape.current.scale.setScalar(T.MathUtils.damp(shape.current.scale.x, 0.45 + 0.55 * focus, 6, dt))
  })
  return (
    <group ref={group} position={[6 * Math.sin(angle), 3, 6 * Math.cos(angle)]} rotation-y={angle}>
      <Frame width={4.6} height={5} tint={new T.Color(accent).multiplyScalar(1.7)} />
      <mesh position-z={0.12}>
        <planeGeometry args={[4.52, 4.92]} />
        <shaderMaterial
          ref={shader}
          transparent
          depthWrite={false}
          vertexShader={vertex}
          fragmentShader={film}
          uniforms={{
            time: { value: 0 },
            fade: { value: 0 },
            focus: { value: 0 },
            id: { value: index },
            pointer: { value: new T.Vector2() },
            ink: { value: new T.Color(ink) },
            accent: { value: new T.Color(accent) },
          }}
        />
      </mesh>
      <mesh ref={shape} position-z={0.63} renderOrder={2}>
        {index === 0 ? (
          <icosahedronGeometry args={[0.79, 1]} />
        ) : index === 1 ? (
          <torusKnotGeometry args={[0.48, 0.12, 80, 8]} />
        ) : (
          <octahedronGeometry args={[0.87, 2]} />
        )}
        <meshBasicMaterial
          transparent
          opacity={0.52}
          color={accent}
          wireframe
          blending={T.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

function ProjectRing() {
  const ring = useRef<T.Group>(null!)
  useFrame((_, dt) => {
    const { project, drag, progress } = lab.getState()
    const target = (-(project + drag) * tau) / projects.length
    ring.current.rotation.y =
      progress <= 4.32 || progress >= 5.32
        ? target
        : T.MathUtils.damp(ring.current.rotation.y, target, drag ? 24 : 7, dt)
  })
  return (
    <group position-z={-109}>
      <group ref={ring}>
        {projects.map((p, i) => (
          <Artifact key={p.title} index={i} />
        ))}
      </group>
      <Pool position={[0, 0.03, 6]} size={8} />
      <mesh rotation-x={Math.PI / 2} position-y={0.035}>
        <torusGeometry args={[6, 0.034, 6, 112]} />
        <meshBasicMaterial color={ice} transparent opacity={0.65} />
      </mesh>
    </group>
  )
}

function Observatory({ lite }: { lite: boolean }) {
  const roof = useRef<T.Group>(null!)
  const dial = useRef<T.Group>(null!)
  const ticks: Part[] = []
  const n = lite ? 60 : 120
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n
    ticks.push([
      [5.65 * Math.sin(a), 0, 5.65 * Math.cos(a)],
      [0.034, 0.04, i % 5 ? 0.15 : 0.53],
      a,
      gold,
    ])
  }
  useFrame(({ clock }) => {
    const p = lab.getState().progress
    if (p <= 5.26 || p >= 8) return
    const open = smooth(p, 6.1, 7.67)
    roof.current.children.forEach((half, i) => {
      half.position.x = (i ? 1 : -1) * open * 17
    })
    dial.current.rotation.y = clock.elapsedTime * 0.057
    dial.current.position.y = 5.1 + open * 2.3
  })
  return (
    <>
      <Rotunda z={-131} radius={15} warm lite={lite} />
      <group ref={roof} position={[0, 13.2, -131]}>
        {[-1, 1].map((s) => (
          <group key={s} rotation-y={s === 1 ? Math.PI : 0}>
            <mesh scale-y={0.46}>
              <sphereGeometry args={[15, 36, 14, -Math.PI / 2, Math.PI, 0, Math.PI / 2]} />
              <meshStandardMaterial
                transparent
                opacity={0.89}
                side={T.DoubleSide}
                color="#372e4a"
                emissive="#251935"
              />
            </mesh>
            <mesh scale={[1, 0.46, 1]} rotation-y={Math.PI / 2}>
              <torusGeometry args={[14.96, 0.086, 8, 64, Math.PI]} />
              <meshBasicMaterial transparent color={gold} />
            </mesh>
            <mesh scale-y={0.46}>
              <sphereGeometry args={[14.93, 16, 7, -Math.PI / 2, Math.PI, 0, Math.PI / 2]} />
              <meshBasicMaterial transparent wireframe color={gold} opacity={0.17} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={dial} position={[0, 5.1, -145]} rotation-x={Math.PI / 2}>
        <Batch parts={ticks} glow />
        {[3.85, 4, 5.22, 6.1].map((r, i) => (
          <mesh key={r} rotation={[Math.PI / 2, 0, i * 0.27]}>
            <torusGeometry args={[r, i === 1 ? 0.066 : 0.022, 6, 112, i === 2 ? 5 : tau]} />
            <meshBasicMaterial
              transparent
              color={gold}
              opacity={0.8}
              blending={T.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
        <mesh position={[4, 0, 0]}>
          <sphereGeometry args={[0.29, 20, 16]} />
          <meshBasicMaterial transparent color={gold} />
        </mesh>
      </group>
      <Pool position={[0, 0.035, -140]} size={19} color={gold} />
    </>
  )
}

export function Rooms({ mobile, low }: { mobile: boolean; low: boolean }) {
  const lite = mobile || low
  return (
    <>
      <Range from={0.65} to={2.35}>
        <Passage start={0} length={24} count={8} />
        <Pool position={[0, 0.035, -22]} size={10} />
      </Range>
      <Range from={1.15} to={2.75}>
        <Rotunda z={-40} radius={15.5} lite={lite} />
        <SkillGalaxy mobile={mobile} lite={lite} />
        <Pool position={[0, 0.035, -40]} size={15} />
      </Range>
      <TimelineTunnel mobile={mobile} />
      <Range from={4.18} to={5.95}>
        <Rotunda z={-109} radius={16} lite={lite} />
      </Range>
      <Range from={4.32} to={5.32} plane={-103}>
        <ProjectRing />
      </Range>
      <Range from={5.26} to={8}>
        <Observatory lite={lite} />
      </Range>
    </>
  )
}
