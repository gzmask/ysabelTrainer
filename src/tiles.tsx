import { useState } from 'react'
import type { Fold, Glyph, Question, Tile } from './model'
import { foldSteps, size, square, unfold } from './geometry'

const spots = [
  [[50, 50]],
  [
    [27, 27],
    [73, 73],
  ],
  [
    [23, 23],
    [50, 50],
    [77, 77],
  ],
  [
    [27, 27],
    [73, 27],
    [27, 73],
    [73, 73],
  ],
  [
    [22, 22],
    [78, 22],
    [50, 50],
    [22, 78],
    [78, 78],
  ],
  [
    [25, 18],
    [75, 18],
    [25, 50],
    [75, 50],
    [25, 82],
    [75, 82],
  ],
]
function Mark({ shape }: { shape: Glyph['shape'] }) {
  switch (shape) {
    case 'circle':
      return <circle r="13" />
    case 'square':
      return <rect x="-12" y="-12" width="24" height="24" rx="2" />
    case 'diamond':
      return <path d="M0 -14 13 0 0 14 -13 0Z" />
    case 'triangle':
      return <path d="M0 -14 14 11 -14 11Z" />
    case 'star':
      return <path d="M0 -14 4 -5 14 -4 7 3 9 13 0 8 -9 13 -7 3 -14 -4 -4 -5Z" />
  }
}
function Symbols({ shape, count, solid }: Glyph) {
  const label = `${count} ${solid ? 'solid' : 'outlined'} ${shape}${count === 1 ? '' : 's'}`
  return (
    <svg role="img" aria-label={label} viewBox="0 0 100 100" className="tile">
      {spots[count - 1].map(([x, y]) => (
        <g
          key={x + '-' + y}
          transform={`translate(${x} ${y}) scale(${count === 1 ? 1.9 : count <= 2 ? 1.2 : 0.9})`}
          stroke="currentColor"
          strokeWidth={solid ? 2 : 3.2}
          fill={solid ? 'currentColor' : 'none'}
          strokeLinejoin="round"
        >
          <Mark shape={shape} />
        </g>
      ))}
    </svg>
  )
}

function Paper({ holes, region = square }: { holes: number[]; region?: typeof square }) {
  const label = holes
    .map((i) => `row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`)
    .join('; ')
  return (
    <svg role="img" aria-label={'Holes: ' + label} viewBox="-0.3 -0.3 8.6 8.6" className="tile">
      <rect width={size} height={size} fill="#dfe7ee" rx=".2" />
      <rect
        x={region.x}
        y={region.y}
        width={region.w}
        height={region.h}
        stroke="currentColor"
        strokeWidth=".16"
        fill="white"
      />
      {Array.from({ length: 7 }, (_, i) => (
        <path key={i} d={`M${i + 1} 0v8M0 ${i + 1}h8`} stroke="#a0b4bf" strokeWidth=".055" />
      ))}
      {holes.map((p) => (
        <circle
          key={p}
          cx={(p % size) + 0.5}
          cy={Math.floor(p / size) + 0.5}
          r=".38"
          fill="#11384c"
        />
      ))}
    </svg>
  )
}

export function TileView({ value }: { value: Tile }) {
  if (typeof value === 'string') return <>{value}</>
  if ('holes' in value) return <Paper holes={value.holes} />
  return <Symbols {...value} />
}

const arrows = { left: '←', right: '→', up: '↑', down: '↓' }
function FoldPuzzle({
  folds,
  punches,
  answered,
}: {
  folds: Fold[]
  punches: number[]
  answered: boolean
}) {
  const [step, setStep] = useState(0)
  const folded = folds.length - step
  const region = foldSteps(folds)[folded - 1]?.after ?? square
  return (
    <div className="paper">
      <Paper holes={unfold(folds, punches, step)} region={region} />
      <div>
        <b>Fold in half</b>
        <ol>
          {folds.map((f, i) => (
            <li key={i} className={i >= folded ? 'undone' : ''}>
              {arrows[f]} {f}
            </li>
          ))}
        </ol>
        {answered ? (
          <button className="soft" onClick={() => setStep(step === folds.length ? 0 : step + 1)}>
            {step === folds.length ? 'Fold again' : 'Unfold one step'}
          </button>
        ) : (
          <small>Punch the dots in the white paper.</small>
        )}
      </div>
    </div>
  )
}

export function Puzzle({ question: q, answered }: { question: Question; answered: boolean }) {
  if (q.folds && q.punches)
    return <FoldPuzzle folds={q.folds} punches={q.punches} answered={answered} />
  if (q.category === 'figure-matrix')
    return (
      <div className="matrix">
        {[0, 2, 4].map((i) => (
          <div className="pair" key={i}>
            <TileView value={q.clues[i]} />
            <span>→</span>
            {i === 4 ? <b>?</b> : <TileView value={q.clues[i + 1]} />}
          </div>
        ))}
      </div>
    )
  return (
    <div className={'clues ' + q.category}>
      {q.clues.map((clue, i) => (
        <span key={i}>
          <TileView value={clue} />
        </span>
      ))}
    </div>
  )
}
