import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react'
import { lab, wrap, focusProject } from './lab'
import { projects, ui } from './data'

export default function Gallery({ calm }: { calm: boolean }) {
  const position = lab((s) => s.project),
    detail = lab((s) => s.detail)
  const dialog = useRef<HTMLDialogElement>(null),
    track = useRef<HTMLDivElement>(null)
  const start = useRef({ x: 0, time: 0, moved: false })
  const i = wrap(position),
    p = projects[i]
  const move = (delta: number) => focusProject(position + delta, detail !== null)
  useEffect(() => {
    if (detail === null) dialog.current?.close()
    else if (!dialog.current?.open) dialog.current?.showModal()
  }, [detail])
  useEffect(() => {
    const node = track.current!
    let last = 0
    function scroll(e: WheelEvent) {
      if (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      if (e.timeStamp - last > 350) {
        focusProject(lab.getState().project + Math.sign(e.deltaX || e.deltaY), false)
        last = e.timeStamp
      }
    }
    node.addEventListener('wheel', scroll, { passive: false })
    return () => node.removeEventListener('wheel', scroll)
  }, [])
  const controls = (
    <div className="controls flex items-center justify-center gap-6">
      <button aria-label="Previous project" onClick={() => move(-1)}>
        <ArrowLeft />
      </button>
      <output>
        0{i + 1} / 0{projects.length}
      </output>
      <button aria-label="Next project" onClick={() => move(1)}>
        <ArrowRight />
      </button>
    </div>
  )
  return (
    <div
      className="gallery"
      role="region"
      aria-label="Project ring"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault()
          move(e.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div className="cards" ref={track} data-lenis-prevent-horizontal="">
        <button
          className="artifact"
          aria-label={ui.explore + ' ' + p.title}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            start.current = { x: e.clientX, time: e.timeStamp, moved: false }
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
            const dx = start.current.x - e.clientX
            if (Math.abs(dx) > 6) {
              start.current.moved = true
              lab.setState({ drag: dx / Math.min(330, innerWidth * 0.7) })
            }
          }}
          onPointerUp={(e) => {
            const dx = start.current.x - e.clientX
            if (start.current.moved && Math.abs(dx) > 25)
              move(
                Math.sign(dx) *
                  (Math.abs(dx) / Math.max(1, e.timeStamp - start.current.time) > 1.6 ? 2 : 1),
              )
            lab.setState({ drag: 0 })
          }}
          onPointerCancel={() => lab.setState({ drag: 0 })}
          onClick={(e) => {
            if (!e.detail || !start.current.moved) focusProject(position)
          }}
        >
          <span className="caption">
            <small>{p.role}</small>
            <span>
              {p.title}
              <ArrowUpRight />
            </span>
            {p.tech.join(' · ')}
          </span>
        </button>
      </div>
      {controls}
      <div className={calm ? 'project-index' : 'sr-only'}>
        {projects.map((item, j) => (
          <article key={item.slug}>
            <h3>{item.title}</h3>
            <p>
              {item.role} · {item.tech.join(', ')}
            </p>
            <ul>
              {item.points.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {calm && (
              <button className="btn" onClick={() => focusProject(j)}>
                {ui.explore}
              </button>
            )}
          </article>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="glass"
        data-lenis-prevent=""
        aria-labelledby="detail-title"
        onCancel={(e) => {
          e.preventDefault()
          focusProject(position, false)
        }}
      >
        <button
          className="close"
          aria-label="Close project"
          onClick={() => focusProject(position, false)}
        >
          <X />
        </button>
        <article key={p.slug}>
          <small>{p.role}</small>
          <h3 id="detail-title">{p.title}</h3>
          <p>
            {p.tech.map((t) => (
              <span className="tag" key={t}>
                {t}
              </span>
            ))}
          </p>
          <ul>
            {p.points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <a className="btn" href={p.github}>
              {ui.github}
              <ArrowUpRight size={16} />
            </a>
            <a className="btn primary" href={p.live}>
              {ui.demo}
              <ArrowUpRight size={16} />
            </a>
          </div>
        </article>
        {controls}
      </dialog>
    </div>
  )
}
