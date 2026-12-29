import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { questions } from './questions'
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

function isDirection(value: string): value is Direction {
  return Object.hasOwn(turns, value)
}

function Clues({ question }: { question: (typeof questions)[number] }) {
  if (question.lab === 'Word lab') {
    return <p className="words">{question.clues.join(' · ')}</p>
  }

  return (
    <div className="sequence" role="img" aria-label={question.clues.join(', ') + ', then what?'}>
      {question.clues.map((value) =>
        isDirection(value) ? (
          <Arrow key={value} direction={value} />
        ) : (
          <span key={value}>{value}</span>
        ),
      )}
      <span className="missing">?</span>
    </div>
  )
}

function Preview() {
  const [step, setStep] = useState(0)
  const [answer, setAnswer] = useState<string>()
  const heading = useRef<HTMLHeadingElement>(null)
  const question = questions[step]

  useEffect(() => {
    heading.current?.focus()
  }, [step])

  function goTo(nextStep: number) {
    setAnswer(undefined)
    setStep(nextStep)
  }

  return (
    <main>
      <header>
        <img src={robot} alt="Lab robot" width="72" height="64" />
        <h1>Reasoning Quest</h1>
      </header>
      <section aria-labelledby="question">
        <span className="tag">
          {question ? `${question.lab} · ${step + 1} of ${questions.length}` : 'Warm-up'}
        </span>
        <h2 id="question" ref={heading} tabIndex={-1}>
          {question ? question.prompt : 'Quest complete!'}
        </h2>
        {question ? (
          <>
            <Clues question={question} />
            <div className="choices">
              {question.choices.map((choice) => (
                <button
                  key={choice}
                  aria-pressed={answer === choice}
                  onClick={() => setAnswer(choice)}
                >
                  {isDirection(choice) && <Arrow direction={choice} />}
                  {choice}
                </button>
              ))}
            </div>
            <p role="status">
              {answer === question.correct && 'You got it! '}
              {answer ? question.explanation : question.instruction}
            </p>
            <button className="action" disabled={!answer} onClick={() => goTo(step + 1)}>
              {step + 1 === questions.length ? 'Finish quest' : 'Next question'}
            </button>
          </>
        ) : (
          <>
            <p>You explored turns, number patterns and word groups. Nice work!</p>
            <button className="action" onClick={() => goTo(0)}>
              Play again
            </button>
          </>
        )}
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
)
