import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import { lab } from './lab'
import { input } from './input'

const smooth = T.MathUtils.smoothstep
function trajectory(mobile: boolean) {
  const keys = [0, 0.53, 0.76, 1, 1.55, 2],
    points = [
      [0, mobile ? 4 : 5.2, mobile ? 54 : 38],
      [-1.4, 3.2, 14],
      [0, 2.8, 2],
      [0, 3, -8],
      [0.5, 3.3, -20],
      [0, 5, -29],
    ]
  for (let i = 1; i <= 16; i++) {
    const angle = (i / 16) * Math.PI * 2
    keys.push(2 + i * 0.02)
    points.push(
      mobile
        ? [Math.sin(angle) * 1.4, 5, -29]
        : [Math.sin(angle) * 11, 5 + Math.sin(2 * angle) * 0.68, -40 + Math.cos(angle) * 11],
    )
  }
  keys.push(2.53, 2.73, 3, 4, 5, 5.18, 5.52, 5.72, 6, 7, 7.48, 8)
  points.push(
    [mobile ? 2 : 7, 4, -38],
    [2, 3, -48],
    [0, 3, -58],
    [0, 3, -76],
    [0, 3, -96],
    [0, 3, -96],
    [5, 3.5, -105],
    [3, 4, -115],
    [0, 4, -123],
    [3, 5, -132],
    [2, 15, -140],
    [0, 12, -157],
  )
  const path = new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    false,
    'catmullrom',
    0.4,
  )
  const target = new T.Vector3(),
    eye = new T.Vector3(),
    center = new T.Vector3(0, 3.8, -40)
  return (camera: T.PerspectiveCamera, dt: number, zoom: number) => {
    const { progress: p, intro, speed } = lab.getState()
    const i = Math.max(
      0,
      Math.min(
        keys.length - 2,
        keys.findLastIndex((k) => k <= p),
      ),
    )
    const t = (p - keys[i]) / (keys[i + 1] - keys[i])
    const stop = (v: number) => Number.isInteger(v) || v === 2.32 || v === 5.18
    const a = stop(keys[i]) ? 0 : 1,
      b = stop(keys[i + 1]) ? 0 : 1
    const ease = t * (a + t * (3 - 2 * a - b + t * (a + b - 2)))
    path.getPoint((i + ease) / (keys.length - 1), eye)
    const arrival = 1 - smooth(p, 0, 0.78),
      orbit = smooth(p, 1.45, 2) * (1 - smooth(p, 2.32, 2.64))
    const opening = (1 - intro) ** 3 * arrival
    eye.y += opening * 12
    eye.z += opening * 10
    eye.z -= zoom * 4.45
    target.copy(eye)
    target.z -= 14
    target.y += arrival * (mobile ? 1.6 : 1.85) - opening * 5 - smooth(p, 7.3, 8) * 2.1
    target.lerp(center, orbit)
    eye.x += input.x * 0.38
    eye.y += input.y * 0.21
    // Preserve the viewing direction when the camera trails a fast reverse scroll.
    target.sub(eye)
    camera.position.lerp(eye, 1 - Math.exp(-dt * 14))
    target.add(camera.position)
    camera.lookAt(target)
    camera.fov = T.MathUtils.damp(camera.fov, (mobile ? 64 : 46) + speed * 1.6 - zoom * 4, 6, dt)
    camera.updateProjectionMatrix()
    // Shift the lens without introducing perspective skew in the building's vertical edges.
    camera.projectionMatrix.elements[8] -= mobile ? 0 : arrival * 0.436 + orbit * 0.42
    camera.projectionMatrix.elements[9] += mobile ? arrival * 0.43 - orbit * 0.25 : 0
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
}
export default function CameraRig({ mobile }: { mobile: boolean }) {
  const step = useMemo(() => trajectory(mobile), [mobile]),
    zoom = useRef(0)
  useFrame(({ camera }, dt) => {
    zoom.current = T.MathUtils.damp(zoom.current, lab.getState().detail === null ? 0 : 1, 5, dt)
    step(camera as T.PerspectiveCamera, dt, zoom.current)
  }, -5)
  return null
}
