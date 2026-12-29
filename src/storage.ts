import { useRef, useState } from 'react'
import { backupKey, fresh, parseProgress, storageKey, type Progress } from './practice'

function read() {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(storageKey)
    return { raw, p: raw ? parseProgress(raw) : fresh(), warning: '' }
  } catch {
    return {
      raw,
      p: fresh(),
      warning:
        'Could not open saved progress. It has not been overwritten. Use Parent view to recover it. New answers are in memory only.',
    }
  }
}

export function useProgress() {
  const [initial] = useState(read)
  const [progress, setProgress] = useState(initial.p)
  const [warning, setWarning] = useState(initial.warning)
  const stored = useRef(initial.raw)
  const saved = useRef(initial.p)
  function save(next: Progress, replace = false) {
    try {
      if (!replace && initial.warning && stored.current === initial.raw)
        throw Error('Cannot overwrite unreadable data')
      if (localStorage.getItem(storageKey) !== stored.current)
        throw Error('Progress changed in another tab. Export this session before reloading.')
      const raw = JSON.stringify(next)
      if (replace && stored.current !== null) localStorage.setItem(backupKey, stored.current)
      localStorage.setItem(storageKey, raw)
      stored.current = raw
      setWarning('')
    } catch (error) {
      if (replace)
        throw Error(
          'Change cancelled. Could not safely back up and save. Check storage and other tabs.',
          { cause: error },
        )
      setWarning(
        error instanceof Error && error.message.includes('another tab')
          ? error.message
          : 'Progress is in memory only. Export it before closing this tab.',
      )
    }
    saved.current = next
    setProgress(next)
  }
  return { progress, save, warning, saved, raw: stored.current }
}

export function download(raw: string, name = 'progress') {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  a.href = url
  a.download = `reasoning-quest-${name}-${Date.now()}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
