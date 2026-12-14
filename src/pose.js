import { Matrix4, Quaternion, Vector3 } from 'three'

// Express anatomical rotations in the parent bone's coordinates.
export function rig(scene) {
  scene.updateMatrixWorld(true)
  const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky']
  // WebXR supplies independent tracked joints. Preserve their bind transforms when chaining them.
  for (const name of fingers) {
    const joints = scene.getObjectByName('Armature').children.filter((j) => j.name.startsWith(name))
    for (let i = 1; i < joints.length; i++) joints[i - 1].attach(joints[i])
  }
  const bones = []
  scene.traverse((bone) => {
    if (!bone.name.includes('phalanx') && bone.name !== 'thumb-metacarpal') return
    const local = bone.parent.getWorldQuaternion(new Quaternion()).invert()
    const axis = (x, y, z) => new Vector3(x, y, z).normalize().applyQuaternion(local)
    const finger = fingers.findIndex((f) => bone.name.startsWith(f))
    bones.push({
      bone,
      finger,
      original: bone.quaternion.clone(),
      spread: axis(1, 0, 0),
      bend: finger ? axis(0, 0, -1) : axis(-1, 0, 0.25),
      fan: bone.name.endsWith('proximal') ? [0, 0.17, 0.046, -0.045, -0.17][finger] : 0,
      weight: bone.name.endsWith('distal') ? 0.56 : 1,
    })
  })
  const q = new Quaternion()
  const thumb = scene.getObjectByName('thumb-tip'),
    index = scene.getObjectByName('index-finger-tip')
  const origin = new Vector3(),
    from = new Vector3(),
    to = new Vector3(),
    target = new Vector3()
  const correction = new Quaternion(),
    inverse = new Matrix4()
  return (curls, pinch = 0) => {
    for (const { bone, original, spread, bend, fan, finger, weight } of bones) {
      bone.quaternion
        .copy(original)
        .premultiply(q.setFromAxisAngle(spread, fan))
        .premultiply(q.setFromAxisAngle(bend, curls[finger] * weight))
    }
    if (pinch <= 0) return
    // Aim both fingertips at their midpoint using cyclic coordinate descent.
    target.lerpVectors(thumb.getWorldPosition(from), index.getWorldPosition(to), 0.5)
    for (let pass = 0; pass < 4; pass++)
      for (let j = bones.length - 1; j >= 0; j--) {
        const { bone, finger } = bones[j]
        if (finger > 1) continue
        const tip = finger ? index : thumb
        tip.getWorldPosition(from)
        inverse.copy(bone.parent.matrixWorld).invert()
        origin.copy(bone.position)
        from.applyMatrix4(inverse).sub(origin).normalize()
        to.copy(target).applyMatrix4(inverse).sub(origin).normalize()
        correction.setFromUnitVectors(from, to)
        bone.quaternion.premultiply(q.identity().rotateTowards(correction, 0.33 * Math.min(1, pinch)))
      }
  }
}

// Map the WebXR wrist to the projection origin, palm facing the viewer.
export const basis = [0, 0, 1, -0.009, 0, -1, 0, 0.056, -1, 0, 0, 0.039, 0, 0, 0, 1]
export const tilt = -0.22
