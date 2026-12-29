import { useState } from 'react'
import { categories, names } from './model'
import { backupKey, fresh, importLimit, parseProgress, summary, type Progress } from './practice'
import { download } from './storage'

type Props = {
  progress: Progress
  raw: string | null
  warning: string
  save: (next: Progress, replace?: boolean) => void
}
function backup() {
  try {
    return localStorage.getItem(backupKey)
  } catch {
    return null
  }
}
export function Parent({ progress: p, raw, warning, save }: Props) {
  const [candidate, setCandidate] = useState<Progress>()
  const [notice, setNotice] = useState('')
  const { skills } = summary(p)
  const old = backup()
  function replace(next: Progress) {
    try {
      save(next, true)
      setNotice('Saved. You can download the previous save below.')
      setCandidate(undefined)
    } catch (err) {
      setNotice(String(err))
    }
  }
  async function choose(file: File) {
    setCandidate(undefined)
    setNotice('')
    try {
      if (file.size > importLimit) throw Error()
      setCandidate(parseProgress(await file.text()))
    } catch {
      setNotice(
        'Cannot import this file. Choose a valid Reasoning Quest save (up to 8 MB). Your progress is unchanged.',
      )
    }
  }
  return (
    <section className="parent">
      <h2>Parent view</h2>
      <p>
        Only this browser keeps the record. A progress file includes every puzzle, hint, answer,
        time and correction. Keep it private.
      </p>
      <button className="primary" onClick={() => download(JSON.stringify(p))}>
        Export progress
      </button>
      {warning && raw && (
        <button onClick={() => download(raw, 'recovery')}>Download stored data</button>
      )}
      <label className="file">
        Import progress
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void choose(file)
          }}
        />
      </label>
      {candidate && (
        <div className="note">
          <p>
            Replace this device’s progress with {candidate.sessions.length} sessions and{' '}
            {candidate.sessions.reduce(
              (n, s) => n + s.attempts.filter((a) => a.answers.length).length,
              0,
            )}{' '}
            answered puzzles? The previous save will become your backup.
          </p>
          <button onClick={() => replace(candidate)}>Confirm import</button>
          <button className="quiet" onClick={() => setCandidate(undefined)}>
            Cancel
          </button>
        </div>
      )}
      {old && (
        <button className="quiet" onClick={() => download(old, 'backup')}>
          Download previous save
        </button>
      )}
      <p role="status">{notice}</p>
      <label className="motion">
        <input
          type="checkbox"
          checked={p.reducedMotion}
          onChange={(e) => save({ ...p, reducedMotion: e.target.checked })}
        />{' '}
        Reduce motion
      </label>
      <h3>First attempts</h3>
      <small>
        Independent = right on the first try without hints. Time excludes hidden tabs and reading
        the explanation. Bands are practice settings, not test scores.
      </small>
      {categories.map((c) => {
        const s = skills[c]
        return (
          <div className="skill" key={c}>
            <b>{names[c]}</b>
            <small>
              Band {s.level} of 5 · {s.independent} independent / {s.exposures} answered ·{' '}
              {s.assisted} hinted{' '}
              {s.exposures > 0 && `· ${Math.round(s.firstMs / s.exposures / 1000)}s average`}
            </small>
          </div>
        )
      })}
      <button
        className="quiet"
        onClick={() => {
          if (confirm('Reset all progress on this device? This replaces your previous backup.'))
            replace(fresh())
        }}
      >
        Reset progress
      </button>
    </section>
  )
}
