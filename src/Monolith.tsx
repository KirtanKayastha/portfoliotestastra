import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import HandModel from './HandModel'
import { lab } from './lab'

const ice = new T.Color(0.48, 1.16, 1.5),
  violet = new T.Color(0.71, 0.76, 1.18)
function Prism({
  height,
  radius,
  x,
  z,
  phase,
}: {
  height: number
  radius: number
  x: number
  z: number
  phase: number
}) {
  const geo = useMemo(() => {
    const g = new T.BufferGeometry(),
      verts: number[] = []
    const point = (i: number, y: number) => {
      const a = (i * Math.PI) / 3 + 0.24
      return [Math.sin(a) * radius, y, Math.cos(a) * radius]
    }
    for (let i = 0; i < 6; i++) {
      const b = point(i, 0),
        c = point(i + 1, 0),
        t = point(i, height * (0.7 + 0.12 * Math.cos(i))),
        u = point(i + 1, height * (0.7 + 0.12 * Math.cos(i + 1)))
      verts.push(...b, ...c, ...t, ...c, ...u, ...t, ...t, ...u, radius * 0.24, height, -radius * 0.31)
    }
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.computeVertexNormals()
    return g
  }, [height, radius])
  return (
    <group position={[x, 0, z]} rotation-y={phase}>
      <mesh geometry={geo}>
        <shaderMaterial
          transparent
          side={T.DoubleSide}
          depthWrite={false}
          vertexShader={`varying vec3 p,n;void main(){p=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          uniforms={{ fade: { value: 1 } }}
          fragmentShader={`uniform float fade;varying vec3 p,n;
          void main(){
            float rim=pow(max(0.,1.-abs(n.z)),3.);
            vec3 glass=mix(vec3(.006,.016,.027),vec3(.09,.18,.26),smoothstep(0.,18.,p.y));
            glass+=vec3(.22,.31,.38)*(rim+.65*max(n.y,0.));
            float panel=abs(fract(p.y/1.65+.5)-.5);
            glass*=.6+.4*smoothstep(0.,.015+fwidth(panel),panel);
            glass+=vec3(.36,.24,.13)*pow(max(n.x,0.),6.);
            gl_FragColor=vec4(glass,.88*fade);
          }`}
        />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[geo, 1]} />
        <lineBasicMaterial color={x > 0 ? violet : ice} transparent opacity={0.28} />
      </lineSegments>
    </group>
  )
}
function ready() {
  lab.setState({ loaded: 90 })
}
export default function Monolith() {
  const group = useRef<T.Group>(null),
    rings = useRef<T.Group>(null)
  const previous = useRef(1)
  useFrame(({ clock }) => {
    const p = lab.getState().progress
    group.current!.visible = p < 0.9
    const fade = 1 - T.MathUtils.smoothstep(p, 0.6, 0.9)
    if (fade !== previous.current) {
      previous.current = fade
      group.current!.traverse((node) => {
        const m = (node as T.Mesh).material
        if (m instanceof T.ShaderMaterial && m.uniforms.fade) m.uniforms.fade.value = fade
        else if (m instanceof T.LineBasicMaterial) m.opacity = 0.28 * fade
      })
    }
    rings.current!.rotation.y = clock.elapsedTime * 0.08
  })
  return (
    <group ref={group}>
      <Prism height={23} radius={4.6} x={0} z={-5.8} phase={0} />
      {[-1, 1].map((side) => (
        <group key={side}>
          {[17, 12, 8, 5].map((h, i) => (
            <Prism
              key={h}
              x={side * (4.35 + i * 1.65)}
              height={h * (side > 0 ? 0.84 : 1)}
              z={-3 - (i % 2) * 1.8}
              radius={2.05 - i * 0.27}
              phase={i * 0.43}
            />
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <mesh key={i} position={[side * (2.55 + i * 0.18), 3.55, -i * 0.25]}>
              <boxGeometry args={[0.048, 7.1, 0.06]} />
              <meshBasicMaterial color={i < 2 ? ice : side > 0 ? violet : ice} />
            </mesh>
          ))}
          <mesh position={[side * 2.6, 0.033, 14]}>
            <boxGeometry args={[0.046, 0.045, 28]} />
            <meshBasicMaterial color={side > 0 ? violet : ice} />
          </mesh>
          {Array.from({ length: 13 }, (_, i) => (
            <mesh key={i} position={[side * 2.95, 0.08, i * 2.25]}>
              <boxGeometry args={[0.4, 0.115, 0.14]} />
              <meshBasicMaterial color={ice} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 7.1, 0]}>
        <boxGeometry args={[5.17, 0.085, 0.1]} />
        <meshBasicMaterial color={ice} />
      </mesh>
      <mesh position={[0, 3.54, -0.2]}>
        <planeGeometry args={[5, 7]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`varying vec2 v;void main(){float d=min(v.x,1.-v.x);gl_FragColor=vec4(.22,.72,1., .04+.65*exp(-d*28.)+.4*exp(-v.y*5.));}`}
        />
      </mesh>
      <group position={[0, 11.4, 1.15]} scale={8.4}>
        <HandModel ready={ready} />
      </group>
      <group ref={rings}>
        {[7.4, 8.1, 13.2, 17.3].map((y, i) => (
          <mesh key={y} position={[0, y, -0.1]} rotation-x={Math.PI / 2 + (i > 1 ? 0.19 : 0)}>
            <torusGeometry args={[[6, 6.4, 8, 6][i], 0.027, 5, 120, Math.PI * (i % 2 ? 1.55 : 2)]} />
            <meshBasicMaterial color={i % 2 ? violet : ice} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 24, -5]}>
        <cylinderGeometry args={[0.012, 0.067, 45, 8]} />
        <meshBasicMaterial color={ice} />
      </mesh>
      <mesh position={[0, 13, -6]}>
        <planeGeometry args={[50, 62]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          vertexShader={`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`varying vec2 v;void main(){float ray=pow(abs(sin(atan(v.x,v.y)*44.)),12.);float a=exp(-abs(v.x)*11.-abs(v.y)*4.)*(.44+ray*.26)+.5*exp(-abs(v.x)*135.);gl_FragColor=vec4(.12,.5,1.,a);}`}
        />
      </mesh>
    </group>
  )
}
