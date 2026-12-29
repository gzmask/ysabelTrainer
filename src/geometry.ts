import {
  directions,
  shapes,
  type Category,
  type Fold,
  type Glyph,
  type Item,
  type Random,
} from './model'

export const size = 8
export const square = { x: 0, y: 0, w: size, h: size }
export function foldSteps(folds: Fold[]) {
  let region = square
  return folds.map((direction) => {
    const before = region
    const horizontal = direction === 'left' || direction === 'right'
    const w = horizontal ? region.w / 2 : region.w
    const h = horizontal ? region.h : region.h / 2
    if (!Number.isInteger(w + h)) throw Error('Fold outside grid')
    const crease = horizontal ? region.x + w : region.y + h
    region = {
      x: region.x + (direction === 'right' ? w : 0),
      y: region.y + (direction === 'down' ? h : 0),
      w,
      h,
    }
    return { before, after: region, crease, horizontal, direction }
  })
}
export function validPunches(folds: Fold[]) {
  const { x, y, w, h } = foldSteps(folds).at(-1)?.after ?? square
  return Array.from({ length: w * h }, (_, i) => x + (i % w) + size * (y + Math.floor(i / w)))
}
export function unfold(folds: Fold[], punches: number[], undo = folds.length) {
  const valid = validPunches(folds)
  if (
    !punches.length ||
    new Set(punches).size !== punches.length ||
    punches.some((p) => !valid.includes(p))
  )
    throw Error('Punch outside paper')
  let cells = [...punches]
  for (const { horizontal, crease } of foldSteps(folds).reverse().slice(0, undo)) {
    // The paper halves fully overlap. Reflect cell centres, not grid intersections.
    const copies = cells.map((i) => {
      const x = i % size,
        y = Math.floor(i / size)
      return horizontal ? 2 * crease - 1 - x + size * y : x + size * (2 * crease - 1 - y)
    })
    cells = cells.concat(copies)
  }
  return cells.sort((a, b) => a - b)
}
function paper(level: number, r: Random): Item {
  const first = r.pick(directions)
  const alongX = first === 'left' || first === 'right'
  const x = r.pick(['left', 'right'] as const)
  const y = r.pick(['up', 'down'] as const)
  const folds: Fold[] = [first]
  // Level three folds twice on the same axis. All other double folds cross.
  const secondAlongX = level === 3 ? alongX : !alongX
  if (level > 1) folds.push(secondAlongX ? x : y)
  if (level === 5) folds.push(r.pick(directions))
  const cells = r.shuffle(validPunches(folds))
  const punches = cells.slice(0, level >= 4 ? 2 : 1)
  // Every option retains the punched cells. Substitute a different reflected
  // layer for a distractor, rather than moving the visible punch itself.
  const holes = unfold(folds, punches)
  const choices = [{ holes }]
  for (let i = 0; i < 3; i++) {
    const wrong = cells.slice(punches.length + i, punches.length + i + punches.length)
    const reflected = unfold(folds, wrong).filter((p) => !wrong.includes(p))
    choices.push({ holes: [...punches, ...reflected].sort((a, b) => a - b) })
  }
  const reverse = folds.slice().reverse()
  return {
    prompt: 'Where will the holes be?',
    clues: [],
    choices,
    folds,
    punches,
    rule: folds.join(' → '),
    hints: [
      'Imagine opening the paper one fold at a time.',
      `Undo the fold toward the ${reverse[0] === 'up' ? 'top' : reverse[0] === 'down' ? 'bottom' : reverse[0]} first. Each hole has a twin across the crease.`,
    ],
    explanation: `Undo the folds in reverse order. Each hole appears the same distance across the crease. ${punches.length} × ${2 ** folds.length} layers gives ${choices[0].holes.length} holes.`,
  }
}
function matrix(level: number, r: Random): Item {
  const delta = level === 1 ? 0 : r.pick([-1, 1]) * (level === 3 ? 2 : 1)
  const flip = level === 1 || level >= 4
  const [source, target] = r.shuffle(shapes)
  const counts = r.shuffle([1, 2, 3, 4, 5, 6].filter((n) => n + delta >= 1 && n + delta <= 6))
  const order = r.shuffle(shapes)
  const inputs = [0, 1, 2].map((i) => ({
    shape: level === 5 ? source : order[i],
    count: counts[i],
    solid: i === 0 ? true : i === 1 ? false : !!r.int(2),
  }))
  const transform = (g: Glyph): Glyph => ({
    shape: level === 5 ? target : g.shape,
    count: g.count + delta,
    solid: flip ? !g.solid : g.solid,
  })
  const a = transform(inputs[2])
  const otherCount = delta ? inputs[2].count : a.count === 6 ? 5 : a.count + 1
  const rule = [
    delta ? `${delta > 0 ? 'add' : 'remove'} ${Math.abs(delta)}` : 'keep the count',
    flip ? 'switch solid and outline' : 'keep the fill',
    level === 5 ? `change the shape to ${target}` : 'keep the shape',
  ].join(', ')
  return {
    prompt: 'Complete the bottom row',
    clues: [inputs[0], transform(inputs[0]), inputs[1], transform(inputs[1]), inputs[2]],
    choices: [
      a,
      { ...a, solid: !a.solid },
      { ...a, count: otherCount, shape: level === 5 ? source : a.shape },
      { ...a, solid: !a.solid, count: otherCount, shape: level === 5 ? source : a.shape },
    ],
    hints: [
      'Compare left to right, one row at a time.',
      level === 1
        ? 'Look at the insides of the shapes.'
        : 'Count the shapes. Do the outlines or shapes change too?',
    ],
    rule,
    explanation: `In each row, ${rule}. The last tile needs ${a.count} ${a.solid ? 'solid' : 'outlined'} ${a.shape}${a.count === 1 ? '' : 's'}.`,
  }
}
function group(level: number, r: Random): Item {
  const shape = r.pick(shapes),
    count = r.int(6) + 1,
    solid = !!r.int(2),
    even = count % 2 === 0
  const parity = even ? 'even' : 'odd'
  const fill = solid ? 'solid' : 'outlined'
  const rule = [
    `all are ${shape}s`,
    `each tile has ${count} shapes`,
    `the counts are ${parity}`,
    `the counts are ${parity} and the shapes are ${fill}`,
    `${parity} counts are ${fill} and the other counts have the opposite fill`,
  ][level - 1]
  function matches(g: Glyph) {
    const sameParity = (g.count % 2 === 0) === even
    return [
      g.shape === shape,
      g.count === count,
      sameParity,
      sameParity && g.solid === solid,
      sameParity === (g.solid === solid),
    ][level - 1]
  }
  const pool = r.shuffle(
    shapes.flatMap((shape) =>
      [1, 2, 3, 4, 5, 6].flatMap((count) =>
        [true, false].map((solid) => ({ shape, count, solid })),
      ),
    ),
  )
  const good = pool.filter(matches)
  // Vary irrelevant properties in the examples so they cannot act as a second rule.
  const clues = [good[0]]
  for (let i = 1; i < 3; i++) {
    const g = good.find(
      (t) =>
        (level === 1 || clues.every((c) => c.shape !== t.shape)) &&
        (level === 2 || clues.every((c) => c.count !== t.count)) &&
        (level !== 1 || i !== 1 || t.count % 2 !== clues[0].count % 2) &&
        (level === 4 || i === 2 || t.solid !== clues[0].solid) &&
        (level !== 5 || i !== 2 || t.solid === clues[0].solid),
    )
    if (!g) throw Error('Invalid figure combination')
    clues.push(g)
  }
  const answer = good.find(
    (g) => !clues.includes(g) && (level !== 5 || g.solid !== clues[0].solid),
  )!
  const bad = pool.filter((g) => !matches(g))
  const misses =
    level === 4
      ? [
          bad.find((g) => g.solid === solid)!,
          bad.find((g) => g.count % 2 === count % 2)!,
          bad.find((g) => g.solid !== solid && g.count % 2 !== count % 2)!,
        ]
      : bad.slice(0, 3)
  return {
    prompt: 'Which tile belongs?',
    clues: r.shuffle(clues),
    choices: [answer, ...misses],
    rule,
    hints: [
      'Look for something true of all three tiles.',
      [
        'Compare the shapes, not how many there are.',
        'Count each group.',
        'Think about odd and even numbers.',
        'Check both odd or even and the fill.',
        'Compare filled groups with outlined groups. Which counts go together?',
      ][level - 1],
    ],
    explanation: `Here is the shared rule: ${rule}.`,
  }
}

export function visualItem(category: Category, level: number, r: Random) {
  return category === 'paper-folding'
    ? paper(level, r)
    : category === 'figure-matrix'
      ? matrix(level, r)
      : group(level, r)
}
