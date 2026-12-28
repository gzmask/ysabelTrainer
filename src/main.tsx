import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import robot from './robot.svg'
import './style.css'

const url = new URL(location.href)
if (url.searchParams.has('refresh')) {
  url.searchParams.delete('refresh')
  history.replaceState(history.state, '', url)
}

const turns = { Up: 0, Right: 90, Down: 180, Left: 270 }
type Direction = keyof typeof turns

function Arrow({ direction }: { direction: Direction }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path
        d="M20 34V6 M7 19 20 6 33 19"
        transform={`rotate(${turns[direction]} 20 20)`}
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Preview() {
  const [answer, setAnswer] = useState<Direction>()
  const solved = answer === 'Left'
  return (
    <main>
      <header>
        <img src={robot} alt="Lab robot" width="72" height="64" />
        <h1>Reasoning Quest</h1>
      </header>
      <section aria-labelledby="question">
        <span className="tag">Pattern lab · Preview</span>
        <h2 id="question">Which way next?</h2>
        <div className="sequence" role="img" aria-label="Up, right, down, then what?">
          <Arrow direction="Up" />
          <Arrow direction="Right" />
          <Arrow direction="Down" />
          <span>?</span>
        </div>
        <div className="choices">
          {(['Right', 'Up', 'Left', 'Down'] as const).map((direction) => (
            <button
              key={direction}
              aria-pressed={answer === direction}
              onClick={() => setAnswer(direction)}
            >
              <Arrow direction={direction} />
              {direction}
            </button>
          ))}
        </div>
        <p role="status">
          {solved
            ? 'You got it! Each arrow makes a quarter turn clockwise. After down comes left.'
            : answer
              ? 'Try turning the last arrow clockwise, just like the first two turns.'
              : 'Pick the arrow that keeps the pattern going.'}
        </p>
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
)
