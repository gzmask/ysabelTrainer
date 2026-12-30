import { StrictMode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { categories, domains, names } from './model'
import {
  act,
  current,
  dailyLength,
  due,
  mastery,
  start,
  summary,
  type Action,
  type Progress,
  type Session,
} from './practice'
import { useProgress } from './storage'
import { Parent } from './parent'
import { History } from './history'
import { TileView, Puzzle } from './tiles'
import robot from './robot.svg'
import './style.css'

const url = new URL(location.href)
if (url.searchParams.has('refresh')) {
  url.searchParams.delete('refresh')
  history.replaceState(history.state, '', url)
}

type Screen = 'home' | 'practice' | 'play' | 'done' | 'parent' | 'history'
type Launch = (mode: Session['mode'], target: Session['target']) => void
const initialScreen = (p: Progress): Screen =>
  current(p) ? 'play' : p.sessions.at(-1)?.status === 'finished' ? 'done' : 'home'

function Home({ p, launch, go }: { p: Progress; launch: Launch; go: (screen: Screen) => void }) {
  const { skills, finished } = summary(p)
  const [now] = useState(() => Date.now())
  const review = categories.filter((c) => due(skills[c], now)).length
  const active = current(p)
  const last = p.sessions.at(-1)
  const length = dailyLength(p, now)
  return (
    <>
      <section className="hero">
        <div className="sky">
          <img src={robot} alt="Lab robot" width="112" height="100" />
        </div>
        <h2>
          {active
            ? 'Ready to pick up where you left off?'
            : finished
              ? 'A new puzzle awaits!'
              : 'Ready for a puzzle?'}
        </h2>
        <p>
          {active && last
            ? `Puzzle ${last.attempts.length} of ${last.plan.length} · ${names[active.question.category]}`
            : `${length} mixed puzzles · take your time`}
        </p>
        <button
          className="primary"
          onClick={() => (active ? go('play') : launch('daily', 'mixed'))}
        >
          {active ? 'Continue quest' : "Today's Quest"}
        </button>
        {active && last?.mode !== 'daily' && (
          <button className="quiet" onClick={() => launch('daily', 'mixed')}>
            Today's Quest
          </button>
        )}
      </section>
      <div className="row">
        <h3>Pick a lab</h3>
        <button className="quiet" onClick={() => go('practice')}>
          Free practice
        </button>
      </div>
      <div className="labs">
        {domains.map(({ title, skills: group, icon }, i) => {
          const explored = group.filter((c) => skills[c].exposures > 0).length
          return (
            <button key={title} className={'lab lab' + i} onClick={() => launch('practice', i)}>
              <b aria-hidden="true">{icon}</b>
              <span>
                {title}
                <small>{explored ? `${explored} of 3 skills explored` : 'Explore 3 skills'}</small>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          )
        })}
      </div>
      <div className="row">
        <button
          className="quiet"
          onClick={() => (review ? launch('review', 'mixed') : go('history'))}
        >
          Review {review ? `(${review})` : ''}
        </button>
        <button className="quiet" onClick={() => go('parent')}>
          Parent view
        </button>
      </div>
    </>
  )
}

function Practice({ p, launch }: { p: Progress; launch: Launch }) {
  const { skills } = summary(p)
  return (
    <section>
      <h2>Free practice</h2>
      <p>Choose a skill for five puzzles at your pace.</p>
      {domains.map((d) => (
        <div className="menu" key={d.title}>
          <h3>{d.title}</h3>
          {d.skills.map((c) => (
            <button aria-label={names[c]} key={c} onClick={() => launch('practice', c)}>
              {names[c]}
              <small>{mastery(skills[c])}</small>
            </button>
          ))}
        </div>
      ))}
    </section>
  )
}

function Play({ session, send }: { session: Session; send: (event: Action) => void }) {
  const a = session.attempts.at(-1)!
  const q = a.question
  const index = session.attempts.length
  const answered = a.answers.length > 0
  const last = a.answers.at(-1)
  const solved = last?.choice === q.correct
  const heading = useRef<HTMLHeadingElement>(null)
  const advance = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (answered) advance.current?.scrollIntoView({ block: 'nearest' })
  }, [answered])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [index])
  return (
    <section className="game">
      <div className="row">
        <span className="tag">{names[q.category]}</span>
        <small>
          {index} of {session.plan.length}
        </small>
      </div>
      <div className="rail">
        {session.plan.map((_, i) => (
          <span key={i} className={i < index ? 'on' : ''} />
        ))}
      </div>
      <h2 tabIndex={-1} ref={heading}>
        {q.prompt}
      </h2>
      <div className="puzzle" key={q.id}>
        <Puzzle question={q} answered={answered} />
      </div>
      <div className="choices">
        {q.choices.map((value, i) => {
          const tried = a.answers.some((g) => g.choice === i)
          const right = answered && i === q.correct
          return (
            <button
              key={i}
              className={right ? 'right' : tried ? 'missed' : ''}
              aria-pressed={last?.choice === i}
              disabled={tried || solved}
              onClick={() => send({ choice: i })}
            >
              {right && (
                <span className="badge" aria-label="Correct">
                  ✓
                </span>
              )}
              <TileView value={value} />
            </button>
          )
        })}
      </div>
      {!answered && (
        <div className="help">
          {q.hints.slice(0, a.hints.length).map((h) => (
            <p key={h}>{h}</p>
          ))}
          {a.hints.length < 2 && (
            <button className="quiet" onClick={() => send('hint')}>
              {a.hints.length ? 'Another hint' : 'Hint'}
            </button>
          )}
        </div>
      )}
      <div role="status" className={answered ? 'feedback' : ''}>
        {answered && (
          <>
            <b>
              {solved
                ? a.answers.length === 1
                  ? 'You got it!'
                  : 'Nice correction!'
                : 'Look for the check mark.'}
            </b>{' '}
            {q.explanation}
          </>
        )}
      </div>
      <button ref={advance} className="primary" disabled={!answered} onClick={() => send('next')}>
        {index === session.plan.length ? 'Finish quest' : 'Next question'}
      </button>
    </section>
  )
}

function App() {
  const { progress: p, save, warning, saved, raw } = useProgress()
  const [screen, go] = useState<Screen>(() => initialScreen(p))
  const clock = useRef(0)
  const s = p.sessions.at(-1)
  const { xp, skills } = summary(p)
  function send(event: Action) {
    const time = performance.now()
    const elapsed = clock.current ? time - clock.current : 0
    clock.current = time
    const next = act(saved.current, event, Date.now(), elapsed)
    save(next)
    if (!current(next)) go('done')
  }
  const tick = useEffectEvent(() => send('tick'))
  useEffect(() => {
    if (screen !== 'play') return
    clock.current = document.hidden ? 0 : performance.now()
    function suspend() {
      if (clock.current) tick()
      clock.current = 0
    }
    function resume() {
      clock.current = performance.now()
    }
    function visibility() {
      if (document.hidden) suspend()
      else resume()
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', suspend)
    window.addEventListener('pageshow', resume)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', suspend)
      window.removeEventListener('pageshow', resume)
    }
  }, [screen])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])
  function home() {
    if (screen === 'play') send('tick')
    go('home')
  }
  const launch: Launch = (mode, target) => {
    if (
      current(p) &&
      !confirm('Start a new set? Answers are saved, but the unfinished set will end.')
    )
      return
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    save(start(p, mode, target, Date.now(), seed))
    go('play')
  }
  return (
    <main className={p.reducedMotion ? 'still' : ''}>
      <header>
        {screen === 'home' ? (
          <img src={robot} alt="" width="42" height="38" />
        ) : (
          <button className="quiet" onClick={home}>
            {screen === 'play' ? 'Pause' : 'Home'}
          </button>
        )}
        <h1>Reasoning Quest</h1>
        <span className="level" title={xp + ' XP'}>
          Lv {1 + Math.floor(xp / 100)}
        </span>
      </header>
      {warning && (
        <p role="alert" className="note">
          {warning}
        </p>
      )}
      {screen === 'home' && <Home p={p} launch={launch} go={go} />}
      {screen === 'practice' && <Practice p={p} launch={launch} />}
      {screen === 'history' && (
        <History p={p} onStart={() => (current(p) ? go('play') : launch('daily', 'mixed'))} />
      )}
      {screen === 'play' && s && <Play session={s} send={send} />}
      {screen === 'done' && s && (
        <section className="complete">
          <img src={robot} alt="Lab robot" width="110" height="98" />
          <h2>Quest complete!</h2>
          <p>
            {s.plan.length} puzzles explored · {xp} XP total
          </p>
          <small>New puzzle +5 · First try +2 · Correction +1 · New set +5</small>
          <button
            className="primary"
            onClick={() =>
              launch(
                s.mode === 'review' && !categories.some((c) => due(skills[c], Date.now()))
                  ? 'daily'
                  : s.mode,
                s.target,
              )
            }
          >
            Play another
          </button>
          <button className="soft" onClick={home}>
            Done for today
          </button>
        </section>
      )}
      {screen === 'parent' && <Parent progress={p} warning={warning} save={save} raw={raw} />}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
