import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer } from './helpers.js'

let t
before(async () => { t = await startTestServer() })
after(() => t.stop())

const T0 = '2024-05-01T10:00:00.000Z'
const workout = (id, date) => ({
  id, date, name: 'Push', notes: '', createdAt: T0, updatedAt: T0,
  exercises: [{ id: `${id}-e`, name: 'Bench', sets: 3, reps: 8, weightKg: 60 }],
})

test('requires ?today=', async () => {
  const res = await t.call('GET', '/api/stats/progress')
  assert.equal(res.status, 400)
  assert.ok(res.body.error.details.today)
  assert.equal((await t.call('GET', '/api/stats/dashboard?today=nope')).status, 400)
})

test('empty database gives empty stats', async () => {
  const p = await t.call('GET', '/api/stats/progress?today=2024-05-02')
  assert.equal(p.body.totalWorkouts, 0)
  assert.equal(p.body.latestWeighIn, null)
  const d = await t.call('GET', '/api/stats/dashboard?today=2024-05-02')
  assert.equal(d.body.streak, 0)
  assert.equal(d.body.weeklyActivity.length, 7)
})

test('stats reflect logged data for the given today', async () => {
  await t.call('POST', '/api/workouts', workout('w1', '2024-05-01'))
  await t.call('POST', '/api/workouts', workout('w2', '2024-05-02'))
  await t.call('POST', '/api/weight/entries', { id: 'e1', date: '2024-05-01', weightKg: 80 })
  await t.call('POST', '/api/goals', { id: 'g1', type: 'workouts', target: 4, createdAt: T0 })

  const p = await t.call('GET', '/api/stats/progress?today=2024-05-02')
  assert.equal(p.body.totalWorkouts, 2)
  assert.equal(p.body.thisWeek, 2)
  assert.equal(p.body.weight.currentKg, 80)

  const d = await t.call('GET', '/api/stats/dashboard?today=2024-05-02')
  assert.equal(d.body.streak, 2)
  assert.equal(d.body.weeklyGoal, 4)
  assert.equal(d.body.recentWorkouts[0].id, 'w2')
  assert.equal(d.body.recentWorkouts[0].clientId, undefined)
  assert.equal(d.body.topRecords[0].prKg, 60)
})
