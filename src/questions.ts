import { random, categories, type Category, type Question } from './model'
import { wordItem } from './verbal'
import { numberItem } from './numbers'
import { visualItem } from './geometry'

export function generate(category: Category, difficulty: number, seed: number): Question {
  const r = random(seed)
  const domain = Math.floor(categories.indexOf(category) / 3)
  const item =
    domain === 0
      ? wordItem(category, difficulty, seed)
      : domain === 1
        ? numberItem(category, difficulty, r)
        : visualItem(category, difficulty, r)
  const choices = r.shuffle(item.choices)
  return {
    ...item,
    choices,
    correct: choices.indexOf(item.choices[0]),
    category,
    difficulty,
    seed,
    generatorVersion: 1,
    id: `${category}:1:${difficulty}:${seed}`,
  }
}

// Choice order, seed and level are not part of what the player recognizes.
export function fingerprint(q: Question) {
  const clues =
    q.category === 'figure-classification' ? q.clues.map((c) => JSON.stringify(c)).sort() : q.clues
  const punches = q.punches?.slice().sort((a, b) => a - b)
  return JSON.stringify([q.category, clues, q.folds, punches])
}
