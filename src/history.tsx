import { useState } from 'react'
import { names } from './model'
import { current, type Progress } from './practice'
import { Puzzle, TileView } from './tiles'

export function History({ p, onStart }: { p: Progress; onStart: () => void }) {
  const [offset, setOffset] = useState(0)
  const answered = p.sessions.flatMap((s) => s.attempts).filter((a) => a.answers.length)
  const attempt = answered.at(-1 - offset)
  if (!attempt) {
    return (
      <section>
        <h2>Review</h2>
        <p>No answers yet. Solve a puzzle to see it here.</p>
        <button className="primary" onClick={onStart}>
          {current(p) ? 'Continue quest' : "Today's Quest"}
        </button>
      </section>
    )
  }

  const q = attempt.question
  const first = attempt.answers[0].choice
  return (
    <section className="game">
      <h2>Review</h2>
      <p>You're caught up! Look back at your answers.</p>
      <div className="row">
        <button
          className="quiet"
          disabled={offset === answered.length - 1}
          onClick={() => setOffset(offset + 1)}
        >
          Older puzzle
        </button>
        <button className="quiet" disabled={offset === 0} onClick={() => setOffset(offset - 1)}>
          Newer puzzle
        </button>
      </div>
      <small aria-live="polite">
        {names[q.category]} · {answered.length - offset} of {answered.length}
      </small>
      <h3>{q.prompt}</h3>
      <div className="puzzle">
        <Puzzle key={offset} question={q} answered />
      </div>
      <div className="past-answers">
        {first !== q.correct && (
          <div>
            <small>Your first answer</small>
            <TileView value={q.choices[first]} />
          </div>
        )}
        <div>
          <small>{first === q.correct ? 'You got it right' : 'Correct answer'}</small>
          <TileView value={q.choices[q.correct]} />
        </div>
      </div>
      <p className="feedback">{q.explanation}</p>
    </section>
  )
}
