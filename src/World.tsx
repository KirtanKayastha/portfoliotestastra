import { Canvas, useFrame } from '@react-three/fiber'
import { PerformanceMonitor, useProgress } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import { lab } from './lab'
import CameraRig from './CameraRig'
import Landscape from './Landscape'
import Monolith from './Monolith'
import { Rooms } from './Rooms'
import { Particles, Effects } from './Effects'

function Launch() {
  const frames = useRef(0)
  useFrame((_, dt) => {
    const { loaded, intro } = lab.getState()
    if (loaded === 90 && ++frames.current >= 2) lab.setState({ loaded: 100 })
    if (loaded === 100 && intro < 1)
      lab.setState({ intro: Math.min(1, intro + Math.min(dt, 0.1) / 2.65) })
  })
  return null
}
function fallback() {
  lab.setState({ failed: true })
}
export default function World() {
  const [mobile, setMobile] = useState(() => innerWidth <= 760),
    [low, setLow] = useState(false)
  const progress = useProgress((s) => s.progress)
  useEffect(() => {
    const resize = () => setMobile(innerWidth <= 760)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    lab.setState((s) => ({ loaded: Math.max(s.loaded, 25 + Math.floor(progress * 0.54)) }))
  }, [progress])
  return (
    <div
      className="world"
      role="img"
      aria-label="The Quality Lab, a crystalline tower with a holographic hand and interactive chambers"
    >
      <Canvas
        camera={{ position: [0, 16, 48], near: 0.12, far: 360, fov: 46 }}
        dpr={low ? 0.85 : Math.min(devicePixelRatio, mobile ? 1.25 : 1.5)}
        gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener('webglcontextlost', fallback, { once: true })
        }
      >
        <PerformanceMonitor
          bounds={() => [36, 55]}
          onDecline={() => setLow(true)}
          onIncline={() => setLow(false)}
          flipflops={3}
          onFallback={() => setLow(true)}
        />
        <fogExp2 attach="fog" args={['#071127', 0.019]} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[8, 12, 3]} color="#a4eaff" intensity={1.45} />
        <CameraRig mobile={mobile} />
        <Landscape />
        <Monolith />
        <Rooms mobile={mobile} low={low} />
        <Particles mobile={mobile} low={low} />
        <Effects mobile={mobile} low={low} />
        <Launch />
      </Canvas>
    </div>
  )
}
