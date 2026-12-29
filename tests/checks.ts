import type { Glyph, Question } from '../src/model'

// Solve from the rendered examples, not the generator's answer or seed.
function numeric(q: Question) {
  const clues = q.clues as string[]
  if (q.category === 'number-series') {
    const xs = clues.slice(0, -1).map(Number)
    const jumps = xs.slice(1).map((v, i) => v - xs[i])
    const last = xs.at(-1)!
    const candidates = new Set<number>()
    if (jumps.every((x) => x === jumps[0])) candidates.add(last + jumps[0])
    if (jumps.every((x, i) => x === jumps[0] + i)) candidates.add(last + jumps.length + jumps[0])
    if (jumps.every((x, i) => x === jumps[i % 2])) candidates.add(last + jumps[jumps.length % 2])
    const factor = xs[1] / xs[0]
    if (xs.slice(1).every((x, i) => x === xs[i] * factor)) candidates.add(last * factor)
    if (candidates.size !== 1) throw Error('Ambiguous series: ' + q.id)
    return [...candidates][0]
  }
  if (q.category === 'number-analogy') {
    const [[x, y], [a, b], [c]] = clues.map((line) => line.split(' → ').map(Number))
    const k = (y - b) / (x - a)
    return y + k * (c - x)
  }
  const [a, b, c] = clues[0].match(/\d+/g)!.map(Number)
  return [b - a, a - b, b / a, (c - b) / a, c / b - a][q.difficulty - 1]
}
function visual(q: Question, g: Glyph) {
  const [a, b, c, d, e] = q.clues as Glyph[]
  if (q.category === 'figure-matrix') {
    const transforms = (x: Glyph, y: Glyph) =>
      y.count - x.count === b.count - a.count &&
      (x.solid === y.solid) === (a.solid === b.solid) &&
      y.shape === (a.shape === b.shape ? x.shape : b.shape)
    return transforms(c, d) && transforms(e, g)
  }
  const parity = a.count % 2 === g.count % 2
  const fill = a.solid === g.solid
  return [a.shape === g.shape, a.count === g.count, parity, parity && fill, parity === fill][
    q.difficulty - 1
  ]
}

export function checkSolution(q: Question) {
  if (q.category.startsWith('number')) {
    const n = numeric(q)
    if (!Number.isInteger(n) || n < 0 || q.choices[q.correct] !== String(n)) throw Error(q.id)
  }
  if (q.category.startsWith('figure')) {
    for (const [i, tile] of q.choices.entries()) {
      if (visual(q, tile as Glyph) !== (i === q.correct)) throw Error(q.id)
    }
    if (q.category === 'figure-classification' && !(q.clues as Glyph[]).every((g) => visual(q, g)))
      throw Error(q.id)
  }
  if (q.category === 'paper-folding') {
    // Fold every possible original cell forward, independently of reverse unfolding.
    const original = Array.from({ length: 64 }, (_, i) => i).filter((cell) => {
      let x = cell % 8,
        y = Math.floor(cell / 8),
        left = 0,
        top = 0,
        w = 8,
        h = 8
      for (const f of q.folds!) {
        if (f === 'left' || f === 'right') {
          w /= 2
          const middle = left + w
          if ((f === 'left') === x >= middle) x = 2 * middle - x - 1
          if (f === 'right') left = middle
        } else {
          h /= 2
          const middle = top + h
          if ((f === 'up') === y >= middle) y = 2 * middle - y - 1
          if (f === 'down') top = middle
        }
      }
      return q.punches!.includes(x + 8 * y)
    })
    for (const [i, item] of q.choices.entries()) {
      const { holes } = item as { holes: number[] }
      if (
        holes.length !== original.length ||
        !q.punches!.every((p) => holes.includes(p)) ||
        original.every((p) => holes.includes(p)) !== (i === q.correct)
      )
        throw Error(q.id)
    }
  }
}
