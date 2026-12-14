import { create } from 'zustand'
import { projects, sections } from './data'

export const stops = [
  'home',
  'about',
  'skills',
  'experience',
  'starboy',
  'projects',
  'leadership',
  'education',
  'contact',
]
export const lab = create(() => ({
  progress: 0,
  speed: 0,
  room: 0,
  project: 0,
  drag: 0,
  detail: null as number | null,
  skill: '',
  intro: 0,
  loaded: 0,
  failed: false,
  sound: false,
}))
export const wrap = (i: number) => ((i % projects.length) + projects.length) % projects.length
export const sectionIndex = (i: number) => (i > 3 ? i - 1 : i)
export const link = (i: number) => '#' + sections[sectionIndex(i)].toLowerCase()
export function focusProject(project: number, open = true) {
  const detail = open ? wrap(project) : null
  lab.setState({ project, detail, drag: 0 })
  const url = detail === null ? '#projects' : '#projects/' + projects[detail].slug
  if (location.hash !== url) history.replaceState(null, '', url)
}
export function route() {
  const [id, slug] = location.hash.slice(1).split('/')
  const stop = Math.max(0, stops.indexOf(id))
  const project = projects.findIndex((p) => p.slug === slug)
  const detail = stop === 5 && project >= 0 ? project : null
  lab.setState({ detail, project: detail ?? lab.getState().project })
  return stop
}
