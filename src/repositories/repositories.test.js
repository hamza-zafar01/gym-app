import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApiClient, ApiError } from '../api/client.js'
import { createApiRepositories } from './apiRepositories.js'
import { createLocalRepositories } from './localRepositories.js'
import { diffById } from './diff.js'

// Fake API: records calls, serves canned GET bodies, echoes bodies on POST/PUT.
function fakeApi(gets = {}) {
  const calls = []
  return {
    calls,
    get: async (p) => gets[p],
    post: async (p, b) => (calls.push(['POST', p, b.id]), b),
    put: async (p, b) => (calls.push(['PUT', p, b]), b),
    del: async (p) => (calls.push(['DELETE', p]), null),
  }
}

test('diffById splits created, updated and deleted', () => {
  const d = diffById([{ id: 'a', v: 1 }, { id: 'b', v: 1 }], [{ id: 'b', v: 2 }, { id: 'c', v: 1 }])
  assert.deepEqual(d.created.map((r) => r.id), ['c'])
  assert.deepEqual(d.updated.map((r) => r.id), ['b'])
  assert.deepEqual(d.deleted.map((r) => r.id), ['a'])
})

test('workouts load newest first and create oldest first', async () => {
  const api = fakeApi({ '/workouts': [{ id: 'old' }, { id: 'new' }] })
  const { workouts } = createApiRepositories(api)
  const loaded = await workouts.load()
  assert.deepEqual(loaded.map((w) => w.id), ['new', 'old'])
  const next = [{ id: 'n2' }, { id: 'n1' }, ...loaded]
  await workouts.save(next)
  assert.deepEqual(api.calls.map((c) => c[2]), ['n1', 'n2'])
  // Snapshot advanced: saving the same list again sends nothing.
  api.calls.length = 0
  await workouts.save(next)
  assert.equal(api.calls.length, 0)
})

test('planner keeps array order and sends per-record calls', async () => {
  const api = fakeApi({ '/planner': [{ id: 'p1', day: 1 }] })
  const { planner } = createApiRepositories(api)
  await planner.load()
  await planner.save([{ id: 'p1', day: 2 }, { id: 'p2' }])
  assert.deepEqual(api.calls.map((c) => c[0] + ' ' + c[1]), ['PUT /planner/p1', 'POST /planner'])
})

test('a failed call keeps the snapshot so a retry resends only the rest', async () => {
  const api = fakeApi({ '/planner': [] })
  let fail = true
  const post = api.post
  api.post = async (p, b) => {
    if (b.id === 'b' && fail) throw new ApiError(500, 'X', 'boom')
    return post(p, b)
  }
  const { planner } = createApiRepositories(api)
  await planner.load()
  await assert.rejects(planner.save([{ id: 'a' }, { id: 'b' }]), ApiError)
  fail = false
  api.calls.length = 0
  await planner.save([{ id: 'a' }, { id: 'b' }])
  assert.deepEqual(api.calls.map((c) => c[2]), ['b'])
})

test('weight saves entries and only the changed settings', async () => {
  const api = fakeApi({ '/weight': { entries: [], startingKg: 80, targetKg: null } })
  const { weight } = createApiRepositories(api)
  const data = await weight.load()
  assert.deepEqual(data, { entries: [], startingKg: 80, targetKg: null })
  await weight.save({ entries: [{ id: 'e', date: '2026-01-01', weightKg: 79 }], startingKg: 80, targetKg: 70 })
  assert.deepEqual(api.calls.map((c) => c[0] + ' ' + c[1]), ['POST /weight/entries', 'PUT /weight/settings'])
  assert.deepEqual(api.calls[1][2], { targetKg: 70 })
})

test('profile only writes when the name changed', async () => {
  const api = fakeApi({ '/profile': { name: 'Sam' } })
  const { profile } = createApiRepositories(api)
  await profile.load()
  await profile.save({ name: 'Sam' })
  assert.equal(api.calls.length, 0)
  await profile.save({ name: 'Alex' })
  assert.deepEqual(api.calls[0], ['PUT', '/profile', { name: 'Alex' }])
})

test('client maps error bodies and network failures to ApiError', async () => {
  const body = { error: { code: 'VALIDATION', message: 'Bad', details: { date: 'x' } } }
  const api = createApiClient({ fetch: async () => ({ ok: false, status: 400, json: async () => body }) })
  await assert.rejects(api.post('/x', {}), (e) => e.status === 400 && e.code === 'VALIDATION' && e.details.date === 'x')
  const down = createApiClient({ fetch: async () => { throw new TypeError('fail') } })
  await assert.rejects(down.get('/x'), (e) => e.status === 0 && e.code === 'NETWORK')
  const noContent = createApiClient({ fetch: async () => ({ ok: true, status: 204 }) })
  assert.equal(await noContent.del('/x'), null)
})

test('local repositories round-trip through injected storage', async () => {
  const store = new Map()
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  const { goals, profile } = createLocalRepositories(storage)
  await goals.save([])
  assert.deepEqual(await goals.load(), [])
  await profile.save({ name: 'Sam' })
  assert.deepEqual(await profile.load(), { name: 'Sam' })
  const refusing = createLocalRepositories({ getItem: () => null, setItem: () => { throw new Error('quota') } })
  await assert.rejects(refusing.planner.save([]))
})
