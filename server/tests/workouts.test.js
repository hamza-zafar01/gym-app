import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer } from './helpers.js'

let t
before(async () => { t = await startTestServer() })
after(() => t.stop())

const T0 = '2024-05-01T10:00:00.000Z'
const workout = (id, extra = {}) => ({
  id, date: '2024-05-01', name: ' Push Day ', notes: '',
  exercises: [{ id: `${id}-e`, name: 'Bench', sets: 3, reps: 8, weightKg: 60 }],
  createdAt: T0, updatedAt: T0, ...extra,
})

test('create keeps ids, timestamps and order', async () => {
  const a = await t.call('POST', '/api/workouts', workout('w1'))
  assert.equal(a.status, 201)
  assert.deepEqual(a.body, { ...workout('w1'), name: 'Push Day' })
  await t.call('POST', '/api/workouts', workout('w2'))
  const list = await t.call('GET', '/api/workouts')
  assert.deepEqual(list.body.map((w) => w.id), ['w1', 'w2'])
  assert.equal(list.body[0]._id, undefined)
})

test('timestamps default when omitted', async () => {
  const { id, createdAt: _c, updatedAt: _u, ...rest } = workout('w3')
  const res = await t.call('POST', '/api/workouts', { id, ...rest })
  assert.match(res.body.createdAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.equal(res.body.updatedAt, res.body.createdAt)
})

test('rejects invalid workouts', async () => {
  const noName = await t.call('POST', '/api/workouts', workout('x', { name: '  ' }))
  assert.ok(noName.body.error.details.name)
  assert.ok((await t.call('POST', '/api/workouts', workout('x', { exercises: [] }))).body.error.details.exercises)
  const badSets = await t.call('POST', '/api/workouts', workout('x', {
    exercises: [{ id: 'e', name: 'Bench', sets: 0, reps: 8, weightKg: 60 }],
  }))
  assert.ok(badSets.body.error.details.exerciseErrors.e.sets)
  assert.equal((await t.call('POST', '/api/workouts', workout('x', { date: 'soon' }))).status, 400)
  assert.equal((await t.call('POST', '/api/workouts', workout('x', { createdAt: 'yesterday' }))).status, 400)
  assert.equal((await t.call('POST', '/api/workouts', workout('w1'))).status, 409)
})

test('update keeps createdAt and position; delete removes', async () => {
  const put = await t.call('PUT', '/api/workouts/w1', workout('w1', { name: 'Pull Day', createdAt: '2000-01-01T00:00:00.000Z' }))
  assert.equal(put.body.name, 'Pull Day')
  assert.equal(put.body.createdAt, T0)
  assert.equal((await t.call('GET', '/api/workouts')).body[0].id, 'w1')
  assert.equal((await t.call('PUT', '/api/workouts/none', workout('none'))).status, 404)
  assert.equal((await t.call('DELETE', '/api/workouts/w2')).status, 204)
  assert.equal((await t.call('DELETE', '/api/workouts/w2')).status, 404)
})
