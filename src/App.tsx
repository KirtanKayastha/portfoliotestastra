import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { AudioLines, Menu, X } from 'lucide-react'
import { lab, sectionIndex } from './lab'
import { projects, sections, ui } from './data'
import Overlay from './Overlay'
import { interactions, toggleSound } from './interactions'
import './App.css'

const World = lazy(() => import('./World'))
const motion = matchMedia('(prefers-reduced-motion: reduce)')
class Boundary extends Component<{ children: ReactNode }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  componentDidCatch() {
    lab.setState({ failed: true })
  }
  render() {
    return this.state.broken ? null : this.props.children
  }
}
function Preloader() {
  const progress = lab((s) => s.loaded)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (progress < 100) return
    const timer = setTimeout(() => setDone(true), 800)
    return () => clearTimeout(timer)
  }, [progress])
  if (done) return null
  return (
    <div
      className={'boot fixed inset-0 grid place-items-center ' + (progress === 100 ? 'complete' : '')}
    >
      <div>
        {ui.boot.map((s, i) => (
          <p key={s} style={{ visibility: progress >= [0, 30, 100][i] ? 'visible' : 'hidden' }}>
            &gt; {s}
          </p>
        ))}
        <progress value={progress} max={100} aria-label="Loading the Quality Lab" />
        <span>{progress}%</span>
      </div>
    </div>
  )
}
function Navigation({
  calm,
  toggle,
  disabled,
}: {
  calm: boolean
  toggle: () => void
  disabled: boolean
}) {
  const [menu, setMenu] = useState(false)
  const sound = lab((s) => s.sound),
    active = lab((s) => sectionIndex(s.room))
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const links = sections.map((s, i) => (
    <a
      key={s}
      href={'#' + s.toLowerCase()}
      aria-current={active === i ? 'location' : undefined}
      onClick={() => setMenu(false)}
      aria-label={s}
    >
      <span>{s}</span>
    </a>
  ))
  return (
    <>
      <a href="#home" className="skip">
        Skip to content
      </a>
      <header className="fixed inset-x-0 top-0 flex items-center justify-between">
        <a className="brand" href="#home">
          <svg
            width="41"
            height="46"
            viewBox="0 0 42 46"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <path d="M21 2 40 13v20L21 44 2 33V13zM2 13l19 11 19-11M21 24v20M11 18v10l10 6 10-6V18M11 18l10-6 10 6" />
          </svg>
          {ui.brand}
        </a>
        <div className="tools flex items-center">
          <button aria-pressed={calm} disabled={disabled} onClick={toggle}>
            <i className="switch" />
            {ui.lite}
          </button>
          <button aria-label={ui.sound} aria-pressed={sound} onClick={toggleSound}>
            <AudioLines size={21} />
            <span>
              {ui.sound} {sound ? 'On' : 'Off'}
            </span>
          </button>
          <button
            className="menu"
            aria-label={ui.menu}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
            <span>{ui.menu}</span>
          </button>
        </div>
        {menu && (
          <nav className="drawer glass" aria-label="Menu">
            {links}
          </nav>
        )}
      </header>
      <nav className="dots" aria-label="Section progress">
        {links}
      </nav>
    </>
  )
}
export default function App() {
  const [lite, setLite] = useState(() => localStorage.getItem('lite') === 'true')
  const [reduced, setReduced] = useState(motion.matches),
    [bug, setBug] = useState(false)
  const failed = lab((s) => s.failed),
    active = lab((s) => sectionIndex(s.room)),
    detail = lab((s) => s.detail)
  const calm = failed || reduced || lite
  useEffect(() => {
    const change = () => setReduced(motion.matches)
    motion.addEventListener('change', change)
    return () => motion.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    const cancel = interactions(calm, setBug)
    let stopped = false,
      cleanup: (() => void) | undefined
    import('./motion').then(({ animate }) => {
      if (!stopped) cleanup = animate(calm)
    })
    return () => {
      cancel()
      stopped = true
      cleanup?.()
    }
  }, [calm])
  useEffect(() => {
    const project = detail === null ? null : projects[detail]
    document.title = active || project ? `${project?.title ?? sections[active]} | ${ui.title}` : ui.title
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title)
    document
      .querySelectorAll('meta[name=description],meta[property="og:description"]')
      .forEach((el) => el.setAttribute('content', project?.points[0] ?? ui.descriptions[active]))
  }, [active, detail])
  return (
    <div className={calm ? 'calm' : 'journey'}>
      {!calm && (
        <>
          <Boundary>
            <Suspense fallback={null}>
              <World />
            </Suspense>
          </Boundary>
          <Preloader />
        </>
      )}
      <Navigation
        calm={calm}
        disabled={reduced || failed}
        toggle={() => {
          localStorage.setItem('lite', String(!lite))
          lab.setState({ loaded: 0, intro: 0 })
          setLite(!lite)
        }}
      />
      <main>
        <Overlay calm={calm} />
      </main>
      <div className="cursor" aria-hidden />
      {bug && (
        <div className="bug glass" role="status">
          {ui.bug}
        </div>
      )}
    </div>
  )
}
