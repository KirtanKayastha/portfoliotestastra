import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { basis, rig, tilt } from './pose'
import { input } from './input'

export const hologram = `
uniform float time;
vec3 illuminate(float height,float rim){
  float scan=.86+.14*sin(gl_FragCoord.y*2.2-time*3.);
  float flicker=.985+.015*sin(time*18.);
  vec3 color=mix(vec3(.44,.045,1.),vec3(.0,.84,1.12),smoothstep(.004,.125,height));
  return color*scan*flicker*(.08+.58*pow(rim,2.4));
}`

const fragmentShader = `${hologram}
varying vec3 viewNormal;
varying float height;
varying vec3 bary;
void main(){
  float rim=clamp(1.-abs(normalize(viewNormal).z),0.,1.);
  vec3 d=bary/fwidth(bary);
  float edge=1.-smoothstep(.05,.91,min(d.x,min(d.y,d.z)));
  float point=1.-smoothstep(.0,2.,length((1.-bary)/fwidth(bary)));
  vec3 wire=illuminate(height,0.)*(5.75*edge+11.875*point);
  gl_FragColor=vec4(illuminate(height,rim)+wire+point*.48,1.);
}`

const vertexShader = `
#include <common>
#include <skinning_pars_vertex>
attribute vec3 corner;
uniform float time;
varying vec3 viewNormal;
varying float height;
varying vec3 bary;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  viewNormal=normalMatrix*objectNormal;
  bary=corner;
  height=((modelMatrix*vec4(transformed,1.)).y-8.25)/36.4;
  vec4 pos=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
  if(sin(time*1.4)>.999 && sin(pos.y*85.)>.65) pos.x+=.009;
  gl_Position=pos;
}`

export default function HandModel({ ready }: { ready: () => void }) {
  const source = useGLTF('/hand.glb', '/draco/')
  const group = useRef<T.Group>(null)
  const curls = useRef([0, 0, 0, 0, 0])
  const { scene, pose, material } = useMemo(() => {
    const scene = clone(source.scene)
    const mesh = scene.getObjectByName('r_handMeshNode') as T.SkinnedMesh
    const geo = mesh.geometry.toNonIndexed()
    const corners = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < corners.length / 3; i++) corners[i * 3 + (i % 3)] = 1
    geo.setAttribute('corner', new T.BufferAttribute(corners, 3))
    mesh.geometry = geo
    const material = new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader,
      fragmentShader,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    mesh.material = material
    mesh.frustumCulled = false
    return { scene, pose: rig(scene), material }
  }, [source])
  useEffect(() => {
    ready()
  }, [ready])
  useEffect(
    () => () => {
      material.dispose()
      ;(scene.getObjectByName('r_handMeshNode') as T.Mesh).geometry.dispose()
    },
    [material, scene],
  )
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime,
      g = group.current!,
      hand = input.tracking ?? input
    const mesh = g.getObjectByName('r_handMeshNode') as T.SkinnedMesh<T.BufferGeometry, T.ShaderMaterial>
    mesh.material.uniforms.time.value = t
    const ease = (a: number, b: number) => T.MathUtils.damp(a, b, 6, dt)
    g.rotation.z = ease(g.rotation.z, tilt - hand.x * 0.08 + 0.035 * Math.sin(t * 0.66))
    g.rotation.y = ease(g.rotation.y, hand.x * 0.43 + 0.13 * Math.sin(t * 0.81))
    g.rotation.x = ease(g.rotation.x, hand.y * 0.32 + 0.06 * Math.cos(t))
    g.position.y = -0.375 + Math.sin(t * 1.4) * 0.008
    g.position.x = ease(g.position.x, hand.x * 0.018)
    for (let i = 0; i < 5; i++)
      curls.current[i] = ease(
        curls.current[i],
        input.tracking?.curls[i] ??
          (input.hover
            ? [0.24, 0.88, 0.15, 0.2, 0.23][i]
            : 0.055 + 0.053 * Math.sin(t * 1.6 + i * 0.55)),
      )
    pose(curls.current, input.tracking ? 0 : Math.max(0, (curls.current[1] - 0.12) / 0.76))
  })
  return (
    <group ref={group} rotation={[0, 0, tilt]} scale={5200 / 1200}>
      <group
        matrixAutoUpdate={false}
        matrix={new T.Matrix4().set(...(basis as Parameters<T.Matrix4['set']>))}
      >
        <primitive object={scene} />
      </group>
    </group>
  )
}
