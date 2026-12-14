import fs from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco } from '@gltf-transform/functions'
import codecs from 'draco3dgltf'
import { profile } from './src/data.js'

const assets = 'node_modules/@webxr-input-profiles/assets/'
fs.copyFileSync(assets + 'LICENSE.md', 'public/hand-license.txt')
const io = new NodeIO()
  .registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({ 'draco3d.encoder': await codecs.createEncoderModule() })
const model = await io.read(assets + 'dist/profiles/generic-hand/right.glb')
await model.transform(draco({ method: 'edgebreaker' }))
await io.write('public/hand.glb', model)
fs.cpSync('node_modules/three/examples/jsm/libs/draco/gltf', 'public/draco', { recursive: true })
fs.cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/wasm', { recursive: true })
// Keep existing links to /resume.pdf working.
fs.copyFileSync(`public${profile.resume}`, 'public/resume.pdf')
