import { z } from 'zod'

export const categories = [
  'verbal-analogy',
  'sentence-completion',
  'verbal-classification',
  'number-analogy',
  'number-puzzle',
  'number-series',
  'figure-matrix',
  'paper-folding',
  'figure-classification',
] as const
export type Category = (typeof categories)[number]
export const names: Record<Category, string> = {
  'verbal-analogy': 'Word analogies',
  'sentence-completion': 'Sentence completion',
  'verbal-classification': 'Word groups',
  'number-analogy': 'Number analogies',
  'number-puzzle': 'Number puzzles',
  'number-series': 'Number series',
  'figure-matrix': 'Figure matrices',
  'paper-folding': 'Paper folding',
  'figure-classification': 'Figure groups',
}
export const domains = [
  { title: 'Word Detective', skills: categories.slice(0, 3), icon: 'Aa' },
  { title: 'Number Hacker', skills: categories.slice(3, 6), icon: '123' },
  { title: 'Pattern Master', skills: categories.slice(6), icon: '◇' },
]
export const directions = ['left', 'right', 'up', 'down'] as const
export type Fold = (typeof directions)[number]
export const shapes = ['circle', 'square', 'triangle', 'diamond', 'star'] as const
const glyph = z.strictObject({
  shape: z.enum(shapes),
  count: z.int().min(1).max(6),
  solid: z.boolean(),
})
export type Glyph = z.infer<typeof glyph>
const text = z.string().trim().min(1).max(500)
const cells = z
  .array(z.int().min(0).max(63))
  .min(1)
  .max(16)
  .refine((xs) => new Set(xs).size === xs.length)
const tile = z.union([text, glyph, z.strictObject({ holes: cells })])
export const categorySchema = z.enum(categories)
export const option = z.int().min(0).max(3)
export const seedSchema = z.int().min(0).max(0xffffffff)
export const questionSchema = z
  .strictObject({
    id: text,
    category: categorySchema,
    generatorVersion: z.literal(1),
    seed: seedSchema,
    difficulty: z.int().min(1).max(5),
    prompt: text,
    clues: z.array(tile).max(8),
    choices: z.array(tile).length(4),
    correct: option,
    hints: z.array(text).length(2),
    explanation: text,
    rule: text,
    folds: z.array(z.enum(directions)).min(1).max(3).optional(),
    punches: cells.optional(),
  })
  .refine((q) => new Set(q.choices.map((x) => JSON.stringify(x))).size === 4)
  .refine(({ category, clues, choices, punches, folds }) => {
    // A valid snapshot must also be safe to resume with its category's renderer.
    if (category === 'paper-folding') {
      if (!folds || !punches || clues.length !== 0) return false
      const total = punches.length * 2 ** folds.length
      return choices.every(
        (x) =>
          typeof x === 'object' &&
          'holes' in x &&
          x.holes.length === total &&
          x.holes.every((v, i) => !i || v > x.holes[i - 1]),
      )
    }
    if (folds || punches) return false
    const tiles = [...clues, ...choices]
    if (category === 'figure-matrix' || category === 'figure-classification') {
      return (
        clues.length === (category === 'figure-matrix' ? 5 : 3) &&
        tiles.every((x) => typeof x === 'object' && 'shape' in x)
      )
    }
    return clues.length > 0 && tiles.every((x) => typeof x === 'string')
  })
export type Question = z.infer<typeof questionSchema>
export type Tile = Question['choices'][number]
export type Item = Omit<
  Question,
  'category' | 'difficulty' | 'seed' | 'id' | 'generatorVersion' | 'correct'
>

export function random(seed: number) {
  let n = seed
  function int(limit: number) {
    n = (n + 0x6d2b79f5) >>> 0
    let t = Math.imul(n ^ (n >>> 15), n | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * limit)
  }
  function pick<T>(items: readonly T[]) {
    return items[int(items.length)]
  }
  function shuffle<T>(items: readonly T[]) {
    const copy = [...items]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(i + 1)
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }
  return { int, pick, shuffle }
}
export type Random = ReturnType<typeof random>
