import { createCanvas } from '@napi-rs/canvas'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Matrix4, Vector3 } from 'three'
import fs from 'node:fs'
import { basis, rig, tilt } from './src/pose.js'

globalThis.self = globalThis
const { scene } = await new GLTFLoader().parseAsync(
  new Uint8Array(
    fs.readFileSync('node_modules/@webxr-input-profiles/assets/dist/profiles/generic-hand/right.glb'),
  ).buffer,
  '',
)
rig(scene)([0, 0.04, 0.04, 0.05, 0.1])
scene.updateMatrixWorld(true)
const mesh = scene.getObjectByName('r_handMeshNode')
const m = new Matrix4()
  .makeRotationZ(tilt)
  .multiply(new Matrix4().set(...basis))
  .multiply(mesh.matrixWorld)
const verts = Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) =>
  mesh.getVertexPosition(i, new Vector3()).applyMatrix4(m),
)
const canvas = createCanvas(1200, 1200),
  c = canvas.getContext('2d')
const index = mesh.geometry.index.array
const faces = []
for (let i = 0; i < index.length; i += 3)
  faces.push([verts[index[i]], verts[index[i + 1]], verts[index[i + 2]]])
faces.sort(([a], [b]) => a.z - b.z)
const gradient = c.createLinearGradient(0, 420, 0, 1050)
gradient.addColorStop(0, '#30f5ff')
gradient.addColorStop(0.58, '#439aff')
gradient.addColorStop(1, '#ac60ff')
c.strokeStyle = gradient
c.fillStyle = gradient
for (const face of faces) {
  const [a, b, d] = face
  const edge = 1 - Math.abs(b.clone().sub(a).cross(d.clone().sub(a)).normalize().z)
  c.beginPath()
  for (const v of face) c.lineTo(600 + v.x * 5200, 1050 - v.y * 5200)
  c.closePath()
  c.globalAlpha = 0.09 + 0.38 * edge ** 2
  c.fill()
  c.globalAlpha = face[0].z > 0 ? 0.72 : 0.33
  c.lineWidth = 1.45
  c.stroke()
}
c.globalAlpha = 0.9
c.fillStyle = '#cffbff'
for (const v of verts) {
  c.beginPath()
  c.arc(600 + v.x * 5200, 1050 - v.y * 5200, 2.3, 0, Math.PI * 2)
  c.fill()
}
fs.writeFileSync('public/hand.png', canvas.toBuffer('image/png'))
