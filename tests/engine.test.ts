import { describe, it, expect } from 'vitest'
import { checkSolution } from './checks'
import { categories, questionSchema, type Category } from '../src/model'
import { generate, fingerprint } from '../src/questions'
import { unfold, validPunches } from '../src/geometry'
import { act, start, fresh, current, summary, parseProgress, type Progress } from '../src/practice'

describe('question factory', () => {
  for (const category of categories) {
    it(
      category + ': deterministic, valid snapshots and varied prompts at each level',
      () => {
        const words = categories.indexOf(category) < 3
        const seen = new Set<string>()
        for (let level = 1; level <= 5; level++) {
          const prompts = new Set<string>()
          for (let seed = 0; seed < (words ? 20 : 1000); seed++) {
            const q = generate(category, level, seed)
            questionSchema.parse(q)
            checkSolution(q)
            if (JSON.stringify(q) !== JSON.stringify(generate(category, level, seed)))
              throw Error(q.id)
            if (new Set(q.choices.map((x) => JSON.stringify(x))).size !== 4) throw Error(q.id)
            const answer = q.choices[q.correct]
            if (category === 'paper-folding') {
              const points = unfold(q.folds!, q.punches!)
              if (JSON.stringify(answer) !== JSON.stringify({ holes: points })) throw Error(q.id)
            }
            if (categories.slice(3, 6).includes(category)) {
              if (
                !q.choices.every((x) => typeof x === 'string' && /^\d+$/.test(x)) ||
                !q.explanation.includes(String(answer))
              )
                throw Error(q.id)
            }
            prompts.add(fingerprint(q))
            seen.add(fingerprint(q))
          }
          expect(prompts.size).toBeGreaterThanOrEqual(20)
        }
        if (words) expect(seen.size).toBe(100)
      },
      30000,
    )
  }

  it('reflects cell centres only inside the actual layers and rejects bad punches', () => {
    expect(unfold(['left'], [0])).toEqual([0, 7])
    expect(unfold(['right', 'up'], [5])).toEqual([2, 5, 58, 61])
    expect(unfold(['left', 'right'], [2])).toEqual([1, 2, 5, 6])
    expect(validPunches(['down', 'left'])).toHaveLength(16)
    for (const points of [[7], [0.5], [0, 0], [-1], []])
      expect(() => unfold(['left'], points)).toThrow()
  })
})

const now = new Date(2026, 3, 3, 9).getTime()
const practice = (skill: Category, p = fresh()) => start(p, 'practice', skill, now, 11)
function play(p: Progress, right = true) {
  const correct = current(p)!.question.correct
  return act(p, { choice: right ? correct : (correct + 1) % 4 }, now + 1000, 1000)
}

describe('practice state', () => {
  it('logs first answers and corrections separately and does not double-award', () => {
    const p = practice('number-series')
    const missed = play(p, false)
    const fixed = play(missed)
    expect(current(fixed)!.answers).toHaveLength(2)
    expect(summary(fixed).skills['number-series'].independent).toBe(0)
    expect(summary(fixed).xp).toBeGreaterThan(summary(missed).xp)
    expect(summary(play(fixed)).xp).toBe(summary(fixed).xp)
    expect(parseProgress(JSON.stringify(fixed))).toEqual(fixed)
    expect(() => parseProgress('{"schemaVersion":2}')).toThrow()
    const bad = structuredClone(fixed)
    current(bad)!.question.correct = 8
    expect(() => parseProgress(JSON.stringify(bad))).toThrow()
  })
  it('rejects incomplete visuals before replacing a working checkpoint', () => {
    const broken = practice('figure-matrix')
    current(broken)!.question.clues = []
    expect(() => parseProgress(JSON.stringify(broken))).toThrow()
    const paper = practice('paper-folding')
    current(paper)!.question.choices[0] = 'not a grid'
    expect(() => parseProgress(JSON.stringify(paper))).toThrow()
  })
  it('changes by one band after five attempts; hints are not independent wins', () => {
    for (const mode of ['right', 'miss', 'hint']) {
      let p = practice('number-puzzle')
      for (let i = 0; i < 5; i++) {
        expect(current(p)!.question.difficulty).toBe(2)
        if (mode === 'hint') p = act(p, 'hint', now, 100)
        p = act(play(p, mode !== 'miss'), 'next', now, 0)
      }
      const stats = summary(p)
      expect(stats.skills['number-puzzle'].level).toBe(
        mode === 'right' ? 3 : mode === 'miss' ? 1 : 2,
      )
      expect(summary(act(p, 'next', now, 0)).xp).toBe(stats.xp)
      expect(parseProgress(JSON.stringify(p))).toEqual(p)
    }
  })
  it('covers all categories, schedules fresh missed-skill practice and never immediately repeats', () => {
    const p = start(fresh(), 'daily', 'mixed', now, 17)
    let state = p
    const first = current(p)!.question
    const seen = new Set<string>()
    for (let i = 0; i < 5; i++) {
      seen.add(current(state)!.question.category)
      state = act(play(state, i !== 0), 'next', now, 0)
    }
    const review = start(state, 'review', 'mixed', now, 17)
    expect(current(review)!.question.category).toBe(first.category)
    expect(fingerprint(current(review)!.question)).not.toBe(fingerprint(first))
    const day2 = start(state, 'daily', 'mixed', now + 86400000, 18)
    for (const cat of day2.sessions.at(-1)!.plan) seen.add(cat)
    expect(seen.size).toBe(9)
  })
  it('isolates hints, retries, active response time and explanation time', () => {
    let p = practice('figure-matrix')
    p = act(p, 'hint', now + 200, 200)
    p = act(p, 'tick', now + 500, 300)
    p = play(p, false)
    p = play(p)
    const a = current(p)!
    expect(a.hints).toEqual([now + 200])
    expect(a.activeMs).toBe(1500)
    expect(a.answers[0].activeMs).toBe(1500)
    expect(a.feedbackMs).toBe(1000)
    expect(summary(p).skills['figure-matrix'].assisted).toBe(1)
  })
  it('returns to a missed skill on a later day even after a successful retry today', () => {
    let p = practice('verbal-analogy')
    const q = current(p)!.question
    p = act(play(p, false), 'next', now, 0)
    const equivalent = current(p)!.question
    expect(equivalent.rule).toBe(q.rule)
    expect(fingerprint(equivalent)).not.toBe(fingerprint(q))
    p = play(p)
    expect(() => start(p, 'review', 'mixed', now, 9)).toThrow()
    const follow = start(p, 'review', 'mixed', now + 86400000, 9)
    expect(current(follow)?.reviewOf).toBe(q.id)
  })
  it('uses a new example of the same relationship when reviewing an analogy', () => {
    for (const skill of ['verbal-analogy', 'number-analogy'] as const) {
      const missed = play(practice(skill), false)
      const first = current(missed)!.question
      for (const seed of [0, 51, 74, 500, 4010]) {
        const q = current(start(missed, 'review', 'mixed', now, seed))!.question
        expect(q.rule).toBe(first.rule)
        expect(fingerprint(q)).not.toBe(fingerprint(first))
      }
    }
  })
  it('keeps a stable schema and resumable progress throughout a 14 day sprint', () => {
    let p = fresh()
    for (let i = 0; i < 14; i++) {
      const time = now + i * 86400000
      p = start(p, 'daily', 'mixed', time, 123 + i)
      expect(p.sessions.at(-1)!.plan).toHaveLength(i < 2 ? 5 : i < 7 ? 7 : 10)
      while (current(p)) {
        const choice = current(p)!.question.correct
        p = act(p, { choice }, time + 200, 200)
        p = act(p, 'next', time + 500, 300)
      }
      p = parseProgress(JSON.stringify(p))
    }
    expect(summary(p).finished).toBe(14)
    for (const c of categories) expect(summary(p).skills[c].level).toBeGreaterThanOrEqual(3)
  })
  it('does not recycle the same five prompts on replay', () => {
    for (const skill of categories) {
      let p = fresh()
      const seen = new Set<string>()
      for (let round = 0; round < 3; round++) {
        p = practice(skill, p)
        for (let i = 0; i < 5; i++) {
          const q = current(p)!.question
          seen.add(fingerprint(q))
          p = act(play(p, i % 2 === 0), 'next', now, 0)
        }
      }
      expect(seen.size, skill).toBe(15)
    }
  })
})
