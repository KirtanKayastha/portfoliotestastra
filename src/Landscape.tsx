import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import { lab } from './lab'

const noise = `
float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,w=.5;for(int i=0;i<5;i++){v+=w*noise2(p);p=mat2(1.6,1.28,-1.28,1.6)*p;w*=.5;}return v;}
`
const vertex = `varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`
const sky = `${noise}
varying vec3 world;uniform float dawn,inside,time;
void main(){
 vec3 v=normalize(world-cameraPosition);vec2 p=vec2(atan(v.x,-v.z),v.y);
 float n=fbm(p*vec2(3.,8.)+vec2(.01*time,13.));
 float clouds=fbm(p*vec2(5.,17.)+n*2.);
 float halo=exp(-abs(p.y-.04)*6.);
 vec3 ice=mix(vec3(.025,.115,.21),vec3(.155,.115,.18),smoothstep(-.4,.52,p.x+clouds*.19));
 vec3 col=vec3(.001,.002,.007)+ice*halo*(.48+clouds*1.25);
 col+=vec3(.025,.04,.16)*pow(n,2.)*(1.+clouds*1.5);
 col+=vec3(.025,.28,.48)*exp(-abs(p.x)*4.5-abs(p.y-.15)*5.)*(.2+n);
 col+=vec3(.2,.45,.75)*exp(-abs(p.y-.055)*25.)*(.2+clouds);
 col+=vec3(.13,.055,.31)*smoothstep(.56,.86,clouds)*exp(-abs(p.y-.32-p.x*.38)*7.);
 for(int j=0;j<2;j++){
 vec2 cell=p*(j==0?105.:245.);vec2 id=floor(cell);float pick=hash(id);vec2 o=fract(cell)-.18-.64*vec2(hash(id+4.),hash(id-6.));
 float star=exp(-dot(o,o)*(j==0?165.:65.))*step(j==0?.945:.96,pick);
 col+=vec3(.68,.83,1.)*star*(.4+.22*sin(time+pick*700.))*(j==0?1.:.55);
 }
 float sun=length(p-vec2(.1,.013));
 col=mix(col,vec3(.055,.075,.2)+vec3(1.1,.32,.1)*halo*(.4+.7*clouds)+vec3(1.,.65,.32)*exp(-sun*6.)+vec3(2.)*(1.-smoothstep(.043,.045,sun)),dawn);
 gl_FragColor=vec4(mix(col,vec3(.003,.006,.018),inside*.78),1.);
}`
const lake = `${noise}
varying vec3 world;uniform float dawn,inside,time;
void main(){
 vec2 p=world.xz; float d=length(world-cameraPosition);
 float r=fbm(p*vec2(.95,5.)+vec2(0.,time*.27));float x=abs(p.x+(r-.5)*(.5+.08*abs(p.y)));
 float reflected=exp(-x*.42)*pow(max(r,0.),2.)*exp(-abs(p.y)*.052);
 vec3 col=vec3(.002,.006,.017)+mix(vec3(.019,.08,.19),vec3(.1,.035,.21),smoothstep(-8.,8.,p.x))*r*r;
 col+=mix(vec3(.12,.76,1.7),vec3(.53,.16,1.45),smoothstep(-1.,4.,p.x))*reflected*(1.+step(.64,r)*2.);
 col+=vec3(.15,.72,1.)*exp(-x*3.)*r*r*.8;
 col+=vec3(.06,.16,.29)*smoothstep(25.,105.,d)*(.5+r);
 // Reflected strip lights and expansion joints follow the passage bays.
 float timeline=step(54.,-p.y);
 float bay=3.;
 float joint=abs(fract(p.y/bay+.5)-.5)*bay;
 float passage=smoothstep(-1.,1.,-p.y)*(1.-smoothstep(22.,24.,-p.y))
              +smoothstep(54.,56.,-p.y)*(1.-smoothstep(91.,93.,-p.y));
 float edge=abs(abs(p.x)-mix(3.9,4.5,timeline)+.09*(r-.5));
 vec3 stone=vec3(.009,.016,.025)*(.7+r*.45);
 stone+=vec3(.08,.18,.24)*passage*exp(-edge*1.55)*(.28+.72*exp(-joint*2.))*(.45+r);
 stone*=.65+.35*smoothstep(.0,.024+fwidth(joint),joint);
 col=mix(col,stone,inside);
 col=mix(col,vec3(.12,.055,.14)*(.3+r)+vec3(1.,.4,.17)*exp(-abs(p.x-6.+r*4.)*.14)*r*r,dawn);
 gl_FragColor=vec4(col,1.);
}`

function mountains() {
  const geo = new T.PlaneGeometry(340, 420, 340, 420)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  function hash(x: number, y: number) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.54
    return n - Math.floor(n)
  }
  function sample(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = T.MathUtils.smoothstep(x - a, 0, 1),
      v = T.MathUtils.smoothstep(y - b, 0, 1)
    return (
      (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) +
      (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v
    )
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i) - 130
    // Keep terrain below the waterline throughout the lab's footprint.
    const slope = T.MathUtils.smoothstep(Math.abs(x) + Math.sin(z * 0.09) * 3, 21, 55)
    const distant = T.MathUtils.smoothstep(-z, 185, 265)
    if (!slope && !distant) {
      pos.setXYZ(i, x, -0.7, z)
      continue
    }
    let h = 0
    for (let j = 0; j < 5; j++) {
      const f = 2 ** j
      h += (Math.abs(sample((x * f) / 26 + 6, (z * f) / 28 + 12) - 0.5) * 2) / f ** 0.81
    }
    pos.setXYZ(i, x, h * (slope * (7 + Math.min(19, Math.abs(x) * 0.22)) + distant * 13) - 0.7, z)
  }
  geo.computeVertexNormals()
  return geo
}
const ridgeVertex = `varying vec3 world, slopeNormal;
void main(){
 world=position;
 slopeNormal=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const ridges = `varying vec3 world, slopeNormal;uniform float dawn,inside;
void main(){
 vec3 n=normalize(slopeNormal);
 float light=max(dot(n,normalize(vec3(.55,.32,-.78))),0.);
 float snow=smoothstep(16.,27.,world.y+6.*n.y)*smoothstep(.28,.85,n.y);
 vec3 rock=mix(vec3(.009,.019,.032),vec3(.16,.23,.31),snow);
 vec3 col=rock*(.32+.48*max(n.y,0.)+light*mix(vec3(.65,.88,1.),vec3(3.,1.6,.82),dawn));
 float d=distance(world,cameraPosition);
 float haze=1.-exp(-.004*d*(.55+1.6*exp(-max(world.y,0.)*.17)));
 col=mix(col,mix(vec3(.055,.13,.22),vec3(.56,.26,.17),dawn),haze);
 col*=1.-.78*inside;
 gl_FragColor=vec4(col,1.);
}`
export default function Landscape() {
  const terrain = useMemo(() => mountains(), [])
  const skyRef = useRef<T.Mesh<T.SphereGeometry, T.ShaderMaterial>>(null)
  const peaks = useRef<T.Mesh<T.PlaneGeometry, T.ShaderMaterial>>(null),
    floor = useRef<T.Mesh<T.PlaneGeometry, T.ShaderMaterial>>(null)
  const uniforms = useMemo(() => ({ time: { value: 0 }, inside: { value: 0 }, dawn: { value: 0 } }), [])
  useFrame(({ clock, camera }) => {
    const p = lab.getState().progress
    skyRef.current!.position.copy(camera.position)
    for (const ref of [skyRef, peaks, floor]) {
      const u = ref.current!.material.uniforms
      u.time.value = clock.elapsedTime
      u.dawn.value = T.MathUtils.smoothstep(p, 7.19, 7.97)
      u.inside.value = T.MathUtils.smoothstep(p, 0.45, 0.9) * (1 - T.MathUtils.smoothstep(p, 6.05, 7.5))
    }
  })
  return (
    <>
      <mesh ref={skyRef} renderOrder={-10}>
        <sphereGeometry args={[290, 48, 32]} />
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={sky}
          side={T.BackSide}
          depthWrite={false}
          uniforms={uniforms}
        />
      </mesh>
      <mesh ref={peaks} geometry={terrain}>
        <shaderMaterial vertexShader={ridgeVertex} fragmentShader={ridges} uniforms={uniforms} />
      </mesh>
      <mesh ref={floor} rotation-x={-Math.PI / 2} position={[0, -0.03, -90]}>
        <planeGeometry args={[500, 490]} />
        <shaderMaterial vertexShader={vertex} fragmentShader={lake} uniforms={uniforms} />
      </mesh>
    </>
  )
}
