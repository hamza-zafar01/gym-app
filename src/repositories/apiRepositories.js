import { diffById } from './diff.js'

// Each repository: async load() -> data in the shape the hook uses; async save(whole) -> void, throws ApiError.
// save() diffs against the last-synced snapshot and sends per-record calls (never a bulk replace).
// The snapshot advances after each successful call, so a retry after a partial failure only resends the rest.
// Saves run one at a time.

function serialize() {
  let tail = Promise.resolve()
  return (fn) => {
    const run = tail.then(fn)
    tail = run.catch(() => {})
    return run
  }
}

// Sends the per-record calls that turn the snapshot into `next`.
async function syncList(api, path, snapshot, next, newestFirst) {
  const { created, updated, deleted } = diffById(snapshot.list, next)
  // Create oldest first so the server's insertion order matches the client's.
  const toCreate = newestFirst ? [...created].reverse() : created
  for (const r of deleted) {
    await api.del(`${path}/${encodeURIComponent(r.id)}`)
    snapshot.list = snapshot.list.filter((s) => s.id !== r.id)
  }
  for (const r of updated) {
    const saved = await api.put(`${path}/${encodeURIComponent(r.id)}`, r)
    snapshot.list = snapshot.list.map((s) => (s.id === r.id ? saved : s))
  }
  for (const r of toCreate) {
    const saved = await api.post(path, r)
    snapshot.list = newestFirst ? [saved, ...snapshot.list] : [...snapshot.list, saved]
  }
}

// `newestFirst`: the hook prepends new records, the server returns insertion order.
function listRepository(api, path, { newestFirst = false } = {}) {
  const snapshot = { list: [] }
  const queue = serialize()
  return {
    async load() {
      const list = await api.get(path)
      snapshot.list = newestFirst ? [...list].reverse() : list
      return snapshot.list
    },
    save: (next) => queue(() => syncList(api, path, snapshot, next, newestFirst)),
  }
}

function weightRepository(api) {
  const snapshot = { list: [] }
  let settings = { startingKg: null, targetKg: null }
  const queue = serialize()

  return {
    async load() {
      const data = await api.get('/weight')
      snapshot.list = data.entries
      settings = { startingKg: data.startingKg, targetKg: data.targetKg }
      return { entries: snapshot.list, ...settings }
    },
    save: (next) => queue(async () => {
      await syncList(api, '/weight/entries', snapshot, next.entries, false)
      const changed = {}
      for (const key of ['startingKg', 'targetKg']) {
        if (next[key] !== settings[key]) changed[key] = next[key]
      }
      if (Object.keys(changed).length) {
        const saved = await api.put('/weight/settings', changed)
        settings = { startingKg: saved.startingKg, targetKg: saved.targetKg }
      }
    }),
  }
}

function profileRepository(api) {
  let name = null
  const queue = serialize()
  return {
    async load() {
      const data = await api.get('/profile')
      name = data.name
      return { name }
    },
    save: (next) => queue(async () => {
      if (next.name === name) return
      const saved = await api.put('/profile', { name: next.name })
      name = saved.name
    }),
  }
}

export function createApiRepositories(api) {
  return {
    workouts: listRepository(api, '/workouts', { newestFirst: true }),
    goals: listRepository(api, '/goals', { newestFirst: true }),
    planner: listRepository(api, '/planner'),
    weight: weightRepository(api),
    profile: profileRepository(api),
  }
}
