import { useEffect, useState } from 'react'
import { DATA_SOURCE, repositories, createRepositories } from '../repositories/index.js'
import { isEmptyData, loadEverything, replaceEverything } from '../repositories/backup.js'

// API mode only: when the server has no data but this browser still holds data from the
// local-only version, offers a one-time copy to the server. Local data is left untouched.
export default function MigrationBanner({ onMigrated }) {
  const [localData, setLocalData] = useState(null)
  const [state, setState] = useState('idle') // idle | working | failed

  useEffect(() => {
    if (DATA_SOURCE !== 'api') return
    let cancelled = false
    Promise.all([loadEverything(createRepositories('local')), loadEverything(repositories)])
      .then(([local, remote]) => {
        if (!cancelled && isEmptyData(remote) && !isEmptyData(local)) setLocalData(local)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  if (!localData) return null

  async function handleCopy() {
    setState('working')
    if (await replaceEverything(repositories, localData)) {
      setLocalData(null)
      onMigrated()
    } else {
      setState('failed')
    }
  }

  return (
    <p className="form-summary" role="status">
      This browser has data saved from before the server was added.{' '}
      <button className="btn btn-secondary" onClick={handleCopy} disabled={state === 'working'}>
        {state === 'working' ? 'Copying…' : 'Copy it to the server'}
      </button>
      {state === 'failed' && ' Copy failed; try again.'}
    </p>
  )
}
