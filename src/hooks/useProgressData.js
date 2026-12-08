import { useEffect, useState } from 'react'
import { repositories } from '../repositories/index.js'
import { EMPTY_WEIGHT_DATA } from '../utils/weight.js'

// Read-only view of the workouts, weigh-ins and goals the user has logged.
// It can't change them, so the Progress and Goals pages can't break those pages.
// Read once when the page opens; pages remount on navigation, so it is fresh each visit.
export function useProgressData() {
  const [state, setState] = useState({ workouts: [], weightData: EMPTY_WEIGHT_DATA, goals: [] })
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      repositories.workouts.load(),
      repositories.weight.load(),
      repositories.goals.load(),
    ]).then(
      ([workouts, weightData, goals]) => {
        if (cancelled) return
        setState({ workouts, weightData, goals })
        setStatus('ready')
      },
      () => !cancelled && setStatus('error'),
    )
    return () => { cancelled = true }
  }, [attempt])

  function reload() {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }

  return { ...state, status, reload }
}
