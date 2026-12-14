import { useEffect, useState } from 'react'
import { ArrowUpRight, Download, MapPin, ArrowDown, Hand, Info } from 'lucide-react'
import { lab } from './lab'
import { profile, ui } from './data'

function Typewriter({ calm }: { calm: boolean }) {
  const [text, setText] = useState(profile.lines[0])
  useEffect(() => {
    if (calm) return
    let line = 0,
      count = profile.lines[0].length,
      erase = true,
      timer: number
    function step() {
      count += erase ? -1 : 1
      setText(profile.lines[line].slice(0, count))
      if (!count) {
        line = (line + 1) % profile.lines.length
        erase = false
      } else if (count === profile.lines[line].length) {
        erase = true
        timer = window.setTimeout(step, 4500)
        return
      }
      timer = window.setTimeout(step, erase ? 26 : 58)
    }
    timer = window.setTimeout(step, 6700)
    return () => clearTimeout(timer)
  }, [calm])
  return (
    <p className="type">
      <b>&gt;</b> {calm ? profile.lines[0] : text}
      <i />
    </p>
  )
}
function Tracking() {
  const [state, setState] = useState<'idle' | 'loading' | 'active' | 'error'>('idle')
  const enabled = state === 'loading' || state === 'active'
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const stop = () => setState('idle')
    document.addEventListener('visibilitychange', stop)
    import('./tracking')
      .then(({ track }) => track(controller.signal, () => setState('active')))
      .catch(() => {
        if (!controller.signal.aborted) setState('error')
      })
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', stop)
    }
  }, [enabled])
  return (
    <div className="tracking">
      <button
        aria-describedby="privacy"
        aria-pressed={enabled}
        onClick={() => setState(enabled ? 'idle' : 'loading')}
      >
        <Hand size={17} />
        {state === 'loading' ? ui.waiting : enabled ? ui.stop : ui.tracking}
        <Info size={13} />
      </button>
      <span role="status" id="privacy" className={state === 'error' ? 'shown' : ''}>
        {state === 'error' ? ui.unavailable : ui.privacy}
      </span>
    </div>
  )
}
export default function Hero({ calm }: { calm: boolean }) {
  const active = lab((s) => s.room === 0)
  const [first, last] = profile.name.toUpperCase().split(' ')
  return (
    <section
      id="home"
      className="hero relative flex items-center"
      aria-label="Introduction"
      tabIndex={-1}
    >
      <div className="frame">
        <div className="intro relative">
          <div className="status">
            <i />
            {profile.availability}
          </div>
          <h1>
            <span>{first}</span> <span>{last}</span>
          </h1>
          <p className="roles">
            {profile.roles.map((r, i) => (
              <span key={r}>
                {!!i && <b>·</b>}
                {r}
              </span>
            ))}
          </p>
          <Typewriter calm={calm} />
          <div className="actions flex">
            <a className="btn primary" href="#projects">
              {ui.view}
              <ArrowUpRight size={19} />
            </a>
            <a className="btn" href={profile.resume} download>
              {ui.download}
              <Download size={17} />
            </a>
          </div>
        </div>
        {calm && <img className="poster" src="/hand.png" alt="Holographic hand" />}
        <div className="base absolute inset-x-0 flex items-center justify-between">
          <span className="location flex items-center gap-2">
            <MapPin size={16} />
            {profile.location}
          </span>
          <a href="#about" className="scroll flex items-center gap-3">
            <ArrowDown size={17} />
            {ui.scroll}
          </a>
          {!calm && active && <Tracking />}
        </div>
      </div>
    </section>
  )
}
