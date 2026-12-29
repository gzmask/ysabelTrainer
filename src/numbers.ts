import type { Category, Item, Random } from './model'

export function numberItem(category: Category, level: number, r: Random): Item {
  // Keep distractors near the target and include a mistake specific to the rule.
  function options(answer: number, ...mistakes: number[]) {
    const values = new Set([answer])
    for (const v of [...mistakes, ...r.shuffle([-1, 1, -2, 2, 3, -3].map((x) => answer + x))]) {
      if (v >= 0) values.add(v)
      if (values.size === 4) break
    }
    return [...values].map(String)
  }
  const a = 2 + r.int(9 + level * 2)
  const b = 2 + r.int(3 + level)
  const c = 2 + r.int(8)
  if (category === 'number-analogy') {
    const k = level <= 2 ? 1 : 2 + r.int(level === 3 ? 2 : 4)
    const offset = level === 3 ? 0 : level === 2 || level === 5 ? -b : b
    const transform = (x: number) => x * k + offset
    const [x, y, z] = r.shuffle(Array.from({ length: 12 }, (_, i) => i + Math.max(1, 1 - offset)))
    const steps = [
      k === 1 ? '' : `multiply by ${k}`,
      offset === 0 ? '' : `${offset > 0 ? 'add' : 'subtract'} ${b}`,
    ]
      .filter(Boolean)
      .join(', then ')
    const rule = `${k}x${offset >= 0 ? '+' : ''}${offset}`
    return {
      prompt: 'What completes the last pair?',
      clues: [`${x} → ${transform(x)}`, `${y} → ${transform(y)}`, `${z} → ?`],
      choices: options(transform(z), z * k, z + offset, transform(z) + k),
      rule,
      hints: [
        'Find a rule that works for both pairs.',
        k === 1 ? 'Compare the differences.' : 'Try multiplying first. Check what is left over.',
      ],
      explanation: `For each pair, ${steps}. Starting from ${z}, that gives ${transform(z)}.`,
    }
  }
  if (category === 'number-puzzle') {
    const answer = a
    const [equation, reason] = [
      [`? + ${b} = ${a + b}`, `Subtract ${b} from ${a + b}`],
      [`${a + b} − ? = ${b}`, `Find the difference between ${a + b} and ${b}`],
      [`${b} × ? = ${a * b}`, `Divide ${a * b} into ${b} equal groups`],
      [`? × ${b} + ${c} = ${a * b + c}`, `Subtract ${c} to get ${a * b}, then divide by ${b}`],
      [`(? + ${b}) × ${c} = ${(a + b) * c}`, `Divide by ${c} to get ${a + b}, then subtract ${b}`],
    ][level - 1]
    return {
      prompt: 'Find the missing number',
      clues: [equation],
      choices: options(answer, a + b, Math.abs(a - b), b),
      rule: equation,
      hints: [
        'What operation would undo the last step?',
        level <= 2
          ? 'Use subtraction to find the missing part.'
          : level === 4
            ? 'Undo the addition before the multiplication.'
            : 'Start with equal groups.',
      ],
      explanation: `${reason}. The missing number is ${a}. Check: ${equation.replace('?', String(a))}.`,
    }
  }
  const multiplier = 2 + r.int(2)
  const second = b + 1 + r.int(4)
  const length = level === 3 ? 4 : level === 5 ? 6 : 5
  const terms = [level === 2 ? a + length * b : a]
  for (let i = 0; i < length; i++) {
    const last = terms[i]
    const delta = [b, -b, last * (multiplier - 1), b + i, i % 2 ? second : b][level - 1]
    terms.push(last + delta)
  }
  const answer = terms.pop()!
  const prev = terms.at(-1)!
  const step = prev - terms.at(-2)!
  const rule = [
    `Add ${b} each time`,
    `Subtract ${b} each time`,
    `Multiply by ${multiplier} each time`,
    `Start with +${b} and increase the jump by 1 each time`,
    `Alternate +${b} and +${second}`,
  ][level - 1]
  const jump = answer - prev
  return {
    prompt: 'Which number comes next?',
    clues: [...terms.map(String), '?'],
    choices: options(answer, prev + step, prev - jump, answer + (jump < 0 ? -b : b)),
    rule,
    hints: [
      'Look at the jumps between neighbors.',
      [
        'Are the jumps the same?',
        'Try counting down.',
        'Check how many times bigger each term is.',
        'Do the jumps grow?',
        'Compare every other jump.',
      ][level - 1],
    ],
    explanation: `${rule}. ${prev} ${level === 3 ? '× ' + multiplier : jump < 0 ? '− ' + -jump : '+ ' + jump} = ${answer}.`,
  }
}
