import { z } from 'zod'
import {
  categories,
  categorySchema,
  domains,
  option,
  questionSchema,
  random,
  seedSchema,
  type Category,
  type Question,
} from './model'
import { fingerprint, generate } from './questions'
import { validPunches } from './geometry'

const millis = z.int().nonnegative().max(8640000000000000)
const attemptSchema = z.strictObject({
  question: questionSchema,
  startedAt: millis,
  activeMs: millis,
  feedbackMs: millis,
  hints: z.array(millis).max(2),
  answers: z.array(z.strictObject({ choice: option, at: millis, activeMs: millis })).max(4),
  reviewOf: z.string().max(120).optional(),
})
type Attempt = z.infer<typeof attemptSchema>
const sessionSchema = z.strictObject({
  mode: z.enum(['daily', 'practice', 'review']),
  target: z.union([categorySchema, z.literal('mixed'), z.int().min(0).max(2)]),
  appVersion: z.string().min(1).max(32),
  startedAt: millis,
  seed: seedSchema,
  status: z.enum(['active', 'finished', 'retired']),
  endedAt: millis.optional(),
  plan: z.array(categorySchema).min(1).max(10),
  attempts: z.array(attemptSchema).min(1).max(10),
})
export type Session = z.infer<typeof sessionSchema>
const progressSchema = z.strictObject({
  schemaVersion: z.literal(1),
  reducedMotion: z.boolean(),
  sessions: z.array(sessionSchema),
})
export type Progress = z.infer<typeof progressSchema>
export const fresh = (): Progress => ({ schemaVersion: 1, reducedMotion: false, sessions: [] })
export const storageKey = 'reasoning-quest:progress'
export const backupKey = storageKey + ':backup'
export const importLimit = 8 * 1024 * 1024
export function parseProgress(text: string): Progress {
  if (text.length > importLimit) throw Error('File too large')
  // Unknown schema versions must never silently start a new save.
  const p = progressSchema.parse(JSON.parse(text))
  for (const s of p.sessions) {
    const complete = s.status === 'finished'
    if (
      (s.status === 'active' && s !== p.sessions.at(-1)) ||
      s.attempts.length > s.plan.length ||
      (complete && s.attempts.length !== s.plan.length)
    )
      throw Error('Invalid session')
    for (const [i, a] of s.attempts.entries()) {
      const q = a.question
      if (
        q.category !== s.plan[i] ||
        (!a.answers.length && (complete || i < s.attempts.length - 1))
      )
        throw Error('Invalid checkpoint')
      const guesses = a.answers.map((g) => g.choice)
      if (new Set(guesses).size !== guesses.length || guesses.slice(0, -1).includes(q.correct))
        throw Error('Invalid answers')
      if (q.category === 'paper-folding') {
        if (!q.folds || !q.punches || !q.punches.every((x) => validPunches(q.folds!).includes(x)))
          throw Error('Invalid paper')
      } else if (q.folds || q.punches) throw Error('Unexpected folds')
      if (q.id !== [q.category, q.generatorVersion, q.difficulty, q.seed].join(':'))
        throw Error('Invalid question id')
      if (a.answers.some((g) => g.activeMs !== a.activeMs)) throw Error('Invalid response time')
    }
  }
  return p
}

export function current(p: Progress) {
  const s = p.sessions.at(-1)
  return s?.status === 'active' ? s.attempts.at(-1) : undefined
}
export function day(time: number) {
  const d = new Date(time)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-')
}
function skill() {
  return {
    level: 2,
    exposures: 0,
    assisted: 0,
    independent: 0,
    firstMs: 0,
    last: 0,
    recent: [] as boolean[],
    band: [] as boolean[],
    miss: undefined as Attempt | undefined,
    followUp: undefined as Attempt | undefined,
  }
}
export function summary(p: Progress) {
  const skills = Object.fromEntries(categories.map((c) => [c, skill()])) as Record<
    Category,
    ReturnType<typeof skill>
  >
  const rewarded = new Set<string>()
  let xp = 0,
    finished = 0
  for (const session of p.sessions) {
    let newItems = 0
    for (const a of session.attempts) {
      const first = a.answers[0]
      if (!first) continue
      const q = a.question
      const stat = skills[q.category]
      const correct = first.choice === q.correct
      stat.exposures++
      stat.firstMs += first.activeMs
      stat.last = first.at
      if (!correct) {
        stat.miss = a
        stat.followUp = undefined
      } else if (!a.hints.length) {
        if (stat.miss) stat.followUp = stat.miss
        else if (stat.followUp && day(first.at) !== day(stat.followUp.startedAt))
          stat.followUp = undefined
        stat.miss = undefined
      }
      if (a.hints.length) stat.assisted++
      else {
        if (correct) stat.independent++
        stat.recent = [...stat.recent, correct].slice(-12)
        if (stat.level === q.difficulty) {
          stat.band = [...stat.band, correct].slice(-10)
          if (stat.band.length >= 5) {
            const accuracy = stat.band.filter(Boolean).length / stat.band.length
            const next = stat.level + (accuracy >= 0.8 ? 1 : accuracy < 0.5 ? -1 : 0)
            if (next >= 1 && next <= 5 && next !== stat.level) {
              stat.level = next
              stat.band = []
            }
          }
        }
      }
      const key = fingerprint(q)
      if (!rewarded.has(key)) {
        rewarded.add(key)
        newItems++
        xp += 5 + (correct ? 2 : a.answers.some((x) => x.choice === q.correct) ? 1 : 0)
      }
    }
    if (session.status === 'finished') {
      finished++
      if (newItems) xp += 5
    }
  }
  return { skills, xp, finished }
}
type Stats = ReturnType<typeof summary>['skills'][Category]
export function mastery(s: Stats) {
  if (s.recent.length < 5) return 'Exploring'
  return s.recent.filter(Boolean).length / s.recent.length >= 0.8 ? 'Confident' : 'Practicing'
}
export function due(s: Stats, now: number) {
  return s.miss ?? (s.followUp && day(s.followUp.startedAt) !== day(now) ? s.followUp : undefined)
}

export function dailyLength(p: Progress, now: number) {
  const days = new Set([...p.sessions.map((s) => day(s.startedAt)), day(now)]).size
  return days < 3 ? 5 : days < 8 ? 7 : 10
}

function schedule(
  p: Progress,
  mode: Session['mode'],
  target: Session['target'],
  now: number,
  seed: number,
) {
  const r = random(seed)
  const { skills } = summary(p)
  const all = r.shuffle(categories)
  const review = all.filter((c) => due(skills[c], now))
  const repeat = (pool: Category[], length: number) =>
    Array.from({ length }, (_, i) => pool[i % pool.length])
  if (mode === 'review') {
    if (!review.length) throw Error('Nothing to review')
    return repeat(review, Math.min(5, Math.max(3, review.length)))
  }
  if (mode === 'practice') {
    const group =
      typeof target === 'number' ? domains[target].skills : target === 'mixed' ? all : [target]
    return repeat(r.shuffle(group), 5)
  }
  const length = dailyLength(p, now)
  // Discover all nine first. Later, reserve slots for least-seen, recent
  // challenges, a spaced review and a familiar finish, rotating ties by seed.
  const plan = all.filter((c) => !skills[c].exposures).slice(0, length)
  function include(c: Category | undefined) {
    if (c && !plan.includes(c) && plan.length < length) plan.push(c)
  }
  if (!p.sessions.length) {
    return [
      'figure-matrix',
      'verbal-analogy',
      'number-series',
      'figure-classification',
      'sentence-completion',
    ] as Category[]
  }
  const byExposure = all.slice().sort((a, b) => skills[a].exposures - skills[b].exposures)
  const strength = (s: Stats) => s.recent.filter(Boolean).length / (s.recent.length || 1)
  const byStrength = all.slice().sort((a, b) => strength(skills[a]) - strength(skills[b]))
  include(review[0])
  include(byExposure[0])
  include(byStrength[0])
  include(byStrength.at(-1))
  const focus = all.slice().sort((a, b) => skills[a].last - skills[b].last)
  for (const c of [...focus, ...byExposure]) include(c)
  if (length > plan.length) plan.push(review[0] ?? byExposure[0])
  return plan
}

function pickQuestion(p: Progress, category: Category, seed: number, now: number): Attempt {
  const s = summary(p).skills[category]
  const seen = p.sessions
    .flatMap((round) => round.attempts)
    .filter((a) => a.question.category === category)
  const recent = new Set(seen.slice(-15).map((a) => fingerprint(a.question)))
  const used = new Set(
    seen.filter((a) => a.question.difficulty === s.level).map((a) => fingerprint(a.question)),
  )
  const review = due(s, now)
  const r = random(seed)
  let candidate: Question | undefined
  let best = -1
  // The modulus is a multiple of the 20 items per band, even across seed wrap.
  const words = categories.indexOf(category) < 3
  const wordSeeds = words
    ? r.shuffle(Array.from({ length: 20 }, (_, i) => (seed + i) % 4294967280))
    : []
  for (let i = 0; i < (words ? 20 : 160); i++) {
    const q = generate(category, s.level, words ? wordSeeds[i] : r.int(4294967296))
    const key = fingerprint(q)
    if (recent.has(key) || (review && key === fingerprint(review.question))) continue
    // Prefer unseen prompts. For a miss, preserve the relationship where
    // possible while asking for a different result, not a memorized answer.
    let score = used.has(key) ? 0 : 4
    if (review) {
      const prior = review.question
      if (q.rule === prior.rule) score += 2
      if (JSON.stringify(q.choices[q.correct]) !== JSON.stringify(prior.choices[prior.correct]))
        score++
    }
    if (score > best) {
      candidate = q
      best = score
    }
    if (score === (review ? 7 : 4)) break
  }
  if (!candidate) throw Error('No fresh question')
  return {
    question: candidate,
    startedAt: now,
    activeMs: 0,
    feedbackMs: 0,
    hints: [],
    answers: [],
    ...(review ? { reviewOf: review.question.id } : {}),
  }
}

export function start(
  p: Progress,
  mode: Session['mode'],
  target: Session['target'],
  now: number,
  seed: number,
): Progress {
  const plan = schedule(p, mode, target, now, seed)
  const sessions = p.sessions.map((s): Session =>
    s.status === 'active' ? { ...s, status: 'retired', endedAt: now } : s,
  )
  const attempt = pickQuestion(p, plan[0], seed, now)
  sessions.push({
    appVersion: '1.0.0',
    seed,
    mode,
    target,
    status: 'active',
    startedAt: now,
    plan,
    attempts: [attempt],
  })
  return { ...p, sessions }
}

export type Action = 'hint' | 'next' | 'tick' | { choice: number }
export function act(p: Progress, event: Action, now: number, elapsed: number): Progress {
  const a = current(p)
  if (!a) return p
  const session = p.sessions.at(-1)!
  const attempts = session.attempts.slice()
  const ms = Math.max(0, Math.round(elapsed))
  const next = {
    ...a,
    activeMs: a.activeMs + (a.answers.length ? 0 : ms),
    feedbackMs: a.feedbackMs + (a.answers.length ? ms : 0),
  }
  attempts[attempts.length - 1] = next
  const round = { ...session, attempts }
  const updated = { ...p, sessions: [...p.sessions.slice(0, -1), round] }
  if (event === 'hint') {
    if (!a.answers.length && a.hints.length < 2) next.hints = [...a.hints, now]
  } else if (event === 'next' && a.answers.length) {
    if (attempts.length === round.plan.length) {
      round.status = 'finished'
      round.endedAt = now
    } else {
      const i = attempts.length
      const category = round.plan[i]
      attempts.push(
        pickQuestion(updated, category, (session.seed + Math.imul(i, 2654435761)) >>> 0, now),
      )
    }
  } else if (
    typeof event === 'object' &&
    option.safeParse(event.choice).success &&
    !a.answers.some((g) => g.choice === a.question.correct || g.choice === event.choice)
  ) {
    next.answers = [...a.answers, { choice: event.choice, at: now, activeMs: next.activeMs }]
  }
  return updated
}
