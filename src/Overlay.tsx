import { useState, type FormEvent } from 'react'
import { MapPin, Send, Check, Languages } from 'lucide-react'
import { education, jobs, leadership, profile, sections, skills, stats, ui } from './data'
import Gallery from './Gallery'
import Hero from './Hero'
import { lab } from './lab'

function Title({ index }: { index: number }) {
  return (
    <div className="reveal heading">
      <small>
        // 0{index} {sections[index].toUpperCase()}
      </small>
      <h2>{index === 7 ? profile.contact : sections[index]}</h2>
    </div>
  )
}
function SkillList() {
  const focus = lab((s) => s.skill)
  return (
    <>
      <output className="skill-label">{focus}</output>
      <div className="skill-list glass">
        {Object.entries(skills).map(([name, list]) => (
          <div key={name}>
            <h3>{name}</h3>
            <p>
              {list.map((skill) => (
                <button
                  key={skill}
                  onPointerEnter={() => lab.setState({ skill })}
                  onPointerLeave={() => lab.setState({ skill: '' })}
                  onFocus={() => lab.setState({ skill })}
                  onBlur={() => lab.setState({ skill: '' })}
                  onClick={() => lab.setState({ skill })}
                >
                  {skill}
                </button>
              ))}
            </p>
          </div>
        ))}
        <p>{profile.academic}</p>
      </div>
    </>
  )
}
function Timeline() {
  return (
    <>
      {jobs.map((j, i) => (
        <section key={j.org} id={i ? 'starboy' : 'experience'}>
          <div className="frame">
            <div>
              <Title index={3} />
              <article className="glass job">
                <small>{j.date}</small>
                <h3>{j.title}</h3>
                <strong>{j.org}</strong>
                <ul>
                  {j.points.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>
      ))}
    </>
  )
}
function Contact() {
  const [draft, setDraft] = useState(false)
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const body = `${fields.get('message')}\n\n${fields.get('name')}\n${fields.get('email')}`
    location.href = `mailto:${profile.email}?subject=${encodeURIComponent(ui.subject)}&body=${encodeURIComponent(body)}`
    setDraft(true)
  }
  return (
    <>
      <div className="contact-layout grid md:grid-cols-2 gap-10">
        <div>
          <Title index={7} />
          <a href={'mailto:' + profile.email}>{profile.email}</a>
          <p className="flex items-center gap-2 my-5">
            <MapPin size={16} />
            {profile.location}
          </p>
          <div className="flex gap-5">
            <a href={profile.github} aria-label="GitHub">
              <svg width="26" height="26" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 .4a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.3c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.7-1.3-1.7-1.1-.8.1-.8.1-.8 1.2.1 1.8 1.3 1.8 1.3 1.1 1.9 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6a4.7 4.7 0 0 1 1.3-3.2c-.1-.3-.6-1.6.1-3.2 0 0 1-.4 3.3 1.2a11 11 0 0 1 6 0c2.3-1.6 3.3-1.2 3.3-1.2.7 1.6.2 2.9.1 3.2a4.7 4.7 0 0 1 1.3 3.2c0 4.7-2.9 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .4" />
              </svg>
            </a>
            <a href={profile.linkedin} aria-label="LinkedIn">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M2 2h20v20H2zM5 9v10h3V9zm1.5-5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zM10 9v10h3v-5c0-3 3.4-3 3.4 0v5h3v-6c0-5-5-5-6.4-2.8V9z"
                  fillRule="evenodd"
                />
              </svg>
            </a>
          </div>
          <a className="btn mt-6" href={profile.resume} download>
            {ui.download}
          </a>
        </div>
        <form className="glass grid gap-4" onSubmit={submit} onInput={() => setDraft(false)}>
          {['name', 'email', 'message'].map((name, i) => (
            <label key={name}>
              {ui.fields[i]}
              {i === 2 ? (
                <textarea required name={name} rows={4} />
              ) : (
                <input required name={name} type={i ? 'email' : 'text'} autoComplete={name} />
              )}
            </label>
          ))}
          <button className="btn primary">
            {ui.send}
            <Send size={18} />
          </button>
          {draft && (
            <p role="status" className="success">
              <Check />
              {ui.success}
            </p>
          )}
        </form>
      </div>
      <footer>{profile.footer}</footer>
    </>
  )
}
export default function Overlay({ calm }: { calm: boolean }) {
  return (
    <>
      <Hero calm={calm} />
      <section id="about">
        <div className="frame">
          <div>
            <Title index={1} />
            <div className="glass reveal bio">
              <p>{profile.about}</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {stats.map((s) => (
                  <div key={s.label}>
                    <b>
                      <span data-count={s.value}>{s.value.toLocaleString('en-US')}</span>
                      {s.suffix}
                    </b>
                    {s.label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
      <section id="skills">
        <div className="frame">
          <div>
            <Title index={2} />
            <SkillList />
          </div>
        </div>
      </section>
      <Timeline />
      <section id="projects">
        <div className="frame">
          <div>
            <Title index={4} />
            <Gallery calm={calm} />
          </div>
        </div>
      </section>
      <section id="leadership">
        <div className="frame">
          <div>
            <Title index={5} />
            <div className="grid md:grid-cols-2 gap-8">
              {leadership.map((j) => (
                <article className="glass leader" key={j.org}>
                  <small>{j.date}</small>
                  <h3>{j.title}</h3>
                  <strong>{j.org}</strong>
                  <p>{j.text}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section id="education">
        <div className="frame">
          <div>
            <Title index={6} />
            {education.map(([title, org, date]) => (
              <article className="glass school reveal" key={title}>
                <small>{date}</small>
                <h3>{title}</h3>
                <p>{org}</p>
              </article>
            ))}
            <p className="flex items-center gap-3 mt-8">
              <Languages size={20} />
              {profile.languages}
            </p>
          </div>
        </div>
      </section>
      <section id="contact">
        <div className="frame">
          <div>
            <Contact />
          </div>
        </div>
      </section>
    </>
  )
}
