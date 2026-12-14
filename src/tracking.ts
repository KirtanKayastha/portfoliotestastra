import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { input } from './input'

export async function track(signal: AbortSignal, ready: () => void) {
  signal.throwIfAborted()
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 480, height: 360 },
    audio: false,
  })
  const video = document.createElement('video')
  let detector: HandLandmarker | undefined,
    frame = 0,
    previous = 0
  function close() {
    stream.getTracks().forEach((t) => t.stop())
    video.srcObject = null
    detector?.close()
    detector = undefined
    input.tracking = null
    cancelAnimationFrame(frame)
  }
  signal.addEventListener('abort', close, { once: true })
  try {
    signal.throwIfAborted()
    video.srcObject = stream
    video.muted = true
    await video.play()
    const files = await FilesetResolver.forVisionTasks('/wasm')
    signal.throwIfAborted()
    detector = await HandLandmarker.createFromOptions(files, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      },
      runningMode: 'VIDEO',
      numHands: 1,
    })
    signal.throwIfAborted()
    ready()
    function detect(t: number) {
      if (!detector) return
      if (t - previous > 65 && video.readyState >= 2) {
        previous = t
        const points = detector.detectForVideo(video, t).landmarks[0]
        if (points) {
          const dist = (i: number, j: number) =>
            Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y, points[i].z - points[j].z)
          const curls = [4, 8, 12, 16, 20].map(
            (i) =>
              Math.max(
                0,
                1 - dist(i, i - 3) / (dist(i, i - 1) + dist(i - 1, i - 2) + dist(i - 2, i - 3)),
              ) * 2.5,
          )
          input.tracking = { x: 1 - 2 * points[9].x, y: 1 - 2 * points[9].y, curls }
        } else input.tracking = null
      }
      frame = requestAnimationFrame(detect)
    }
    frame = requestAnimationFrame(detect)
  } catch (error) {
    close()
    throw error
  }
}
