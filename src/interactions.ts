import { lab } from './lab'
import { input } from './input'
let audio: AudioContext | undefined
function tone(from: number, to: number, duration: number, level: number) {
  if (!audio || !lab.getState().sound) return
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime
  osc.frequency.value = from
  osc.frequency.exponentialRampToValueAtTime(to, t + duration)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(level, t + duration * 0.18)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(t + duration + 0.01)
}
export function toggleSound() {
  if (!audio) {
    audio = new AudioContext()
    for (const frequency of [55, 82.55, 110.2]) {
      const osc = audio.createOscillator(),
        gain = audio.createGain()
      gain.gain.value = 0.028
      osc.frequency.value = frequency
      osc.connect(gain).connect(audio.destination)
      osc.start()
    }
  }
  const sound = !lab.getState().sound
  lab.setState({ sound })
  if (sound) {
    void audio.resume()
    tone(530, 780, 0.11, 0.024)
  } else void audio.suspend()
}
export function interactions(calm: boolean, bug: (v: boolean) => void) {
  const ring = document.querySelector<HTMLElement>('.cursor')!
  let target: HTMLElement | null = null,
    keys = '',
    timer: number
  const off = lab.subscribe((s, prev) => {
    if (s.room !== prev.room) tone(225, 44, 0.85, 0.05)
  })
  function move(e: PointerEvent) {
    input.x = (e.clientX / innerWidth) * 2 - 1
    input.y = 1 - (e.clientY / innerHeight) * 2
    ring.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`
    const hit = (e.target as Element).closest<HTMLElement>('a,button,input,textarea')
    if (hit !== target) {
      if (target) target.style.translate = ''
      if (hit) tone(680, 890, 0.07, 0.02)
      target = hit
    }
    input.hover = !!hit
    ring.classList.toggle('over', input.hover)
    if (
      !calm &&
      hit &&
      e.pointerType === 'mouse' &&
      hit.matches('.btn,.tools button,.controls button')
    ) {
      const r = hit.getBoundingClientRect()
      hit.style.translate = `${(e.clientX - r.x - r.width / 2) * 0.08}px ${(e.clientY - r.y - r.height / 2) * 0.15}px`
    }
  }
  function tilt(e: DeviceOrientationEvent) {
    if (e.gamma !== null && e.beta !== null) {
      input.x = Math.tanh(e.gamma / 30)
      input.y = Math.tanh((e.beta - 45) / 40)
    }
  }
  function key(e: KeyboardEvent) {
    if ((e.target as Element).closest('input,textarea,[contenteditable]')) return
    keys = (keys + e.key.toLowerCase()).slice(-3)
    if (keys === 'bug') {
      bug(true)
      clearTimeout(timer)
      timer = window.setTimeout(() => bug(false), 2000)
    }
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('keydown', key)
  if (!calm && matchMedia('(pointer:coarse)').matches) window.addEventListener('deviceorientation', tilt)
  return () => {
    off()
    clearTimeout(timer)
    bug(false)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('keydown', key)
    window.removeEventListener('deviceorientation', tilt)
  }
}
