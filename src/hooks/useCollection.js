import { useEffect, useState } from 'react'
import { repositories } from '../repositories/index.js'

// Shared state for one persisted collection: async load, status, and saves through its repository.
// status: 'loading' | 'ready' | 'error'. Changes show at once; saveFailed turns on if the save is refused.
export function useCollection(name, empty) {
  const repo = repositories[name]
  const [data, setData] = useState(empty)
  const [status, setStatus] = useState('loading')
  const [saveFailed, setSaveFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    repo.load().then(
      (loaded) => {
        if (cancelled) return
        setData(loaded)
        setStatus('ready')
      },
      () => !cancelled && setStatus('error'),
    )
    return () => { cancelled = true }
  }, [repo, attempt])

  function save(next) {
    repo.save(next).then(() => setSaveFailed(false), () => setSaveFailed(true))
  }

  // Every change goes through here: new data into React state and the repository together.
  function commit(change) {
    const next = change(data)
    setData(next)
    save(next)
  }

  function reload() {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }

  return { data, status, saveFailed, commit, reload, retrySave: () => save(data) }
}
