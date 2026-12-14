import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { lab, link, route, stops } from './lab'
gsap.registerPlugin(ScrollTrigger)

export function animate(calm: boolean) {
  const panels = stops.map((id) => document.getElementById(id)!)
  const lenis = calm
    ? null
    : new Lenis({ autoRaf: true, duration: 1.15, prevent: (node) => node.tagName === 'DIALOG' })
  let flight = false
  let step = 0
  function update() {
    const top = scrollY
    let i = panels.findLastIndex((el) => el.offsetTop <= top + 1)
    i = Math.max(i, 0)
    const el = panels[i],
      height = el.offsetHeight
    const fraction = Math.max(0, (top - el.offsetTop) / height)
    const hold = Math.max(0.0001, (height - innerHeight) / height)
    const travel = Math.max(0, (fraction - hold) / (1 - hold))
    const room = Math.min(8, i + Number(travel > 0.5))
    let progress = Math.min(8, i + travel)
    if (!calm) {
      // A long dwell within the core gives the camera space to circle the orb.
      if (i === 2) progress = 2 + Math.min(1, fraction / hold) * 0.32 + travel * 0.68
      if (i === 5) {
        const turn = Math.min(1, fraction / hold)
        progress = 5 + turn * 0.18 + travel * 0.82
        const next = Math.round(turn * 2)
        if (!flight && lab.getState().detail === null && step !== next)
          lab.setState((state) => ({ project: state.project + next - step }))
        step = next
      } else step = i < 5 ? 0 : 2
      document.documentElement.style.setProperty('--journey', String(progress / 8))
    }
    if (!flight && lab.getState().detail === null && link(room) !== location.hash)
      history.replaceState(null, '', link(room))
    lab.setState({ progress, room, speed: Math.min(1, Math.abs(lenis?.velocity ?? 0) / 90) })
  }
  function jump(i: number, instant = false) {
    const el = panels[i]
    if (!lenis || instant) {
      if (lenis) lenis.scrollTo(el.offsetTop, { immediate: true, force: true })
      else window.scrollTo(0, el.offsetTop)
      flight = false
      update()
      return
    }
    flight = true
    lenis.scrollTo(el.offsetTop, {
      duration: Math.min(3.6, 1.35 + Math.abs(i - lab.getState().progress) * 0.35),
      easing: (t) => t * t * (3 - 2 * t),
      onComplete: () => {
        flight = false
        update()
      },
    })
  }
  function hash() {
    jump(route())
  }
  function cancel() {
    flight = false
  }
  function click(e: MouseEvent) {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return
    const i = stops.indexOf(a.hash.slice(1))
    if (i < 0) return
    e.preventDefault()
    history.pushState(null, '', a.hash)
    a.blur()
    jump(i)
  }
  const initial = route()
  const ctx = gsap.context(() => {
    if (calm) return
    for (const el of panels) {
      const content = el.firstElementChild!
      if (el !== panels[0])
        gsap.fromTo(
          content,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 60%', end: 'top 4%', scrub: true },
          },
        )
      if (el !== panels[8])
        gsap.to(content.children, {
          opacity: 0,
          y: -12,
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: 'bottom 98%', end: 'bottom 45%', scrub: true },
        })
      if (el !== panels[0])
        gsap.from(content.querySelectorAll('.heading>*'), {
          clipPath: 'inset(0 0 100% 0)',
          y: 16,
          stagger: 0.22,
          scrollTrigger: { trigger: el, start: 'top 48%', end: 'top 3%', scrub: true },
        })
    }
    document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
      const n = { value: 0 }
      gsap.to(n, {
        value: Number(el.dataset.count),
        duration: 1.25,
        onUpdate: () => {
          el.textContent = Math.round(n.value).toLocaleString('en-US')
        },
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      })
    })
  })
  jump(initial, true)
  lenis?.on('scroll', ScrollTrigger.update)
  window.addEventListener('scroll', update)
  window.addEventListener('resize', update)
  window.addEventListener('hashchange', hash)
  document.addEventListener('click', click)
  window.addEventListener('wheel', cancel)
  window.addEventListener('touchstart', cancel)
  const unsubscribe = lenis?.on('scroll', update)
  return () => {
    window.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
    window.removeEventListener('hashchange', hash)
    window.removeEventListener('wheel', cancel)
    window.removeEventListener('touchstart', cancel)
    document.removeEventListener('click', click)
    unsubscribe?.()
    ctx.revert()
    lenis?.destroy()
    document
      .querySelectorAll<HTMLElement>('[data-count]')
      .forEach((el) => (el.textContent = Number(el.dataset.count).toLocaleString('en-US')))
  }
}
