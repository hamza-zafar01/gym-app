import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer } from './helpers.js'

let t
before(async () => { t = await startTestServer() })
after(() => t.stop())

const NOW = '2024-05-01T10:00:00.000Z'
const weightGoal = { id: 'g1', type: 'weight', target: 75, exercise: '', baselineKg: 90, createdAt: NOW }

test('create round-trips the client id and fields', async () => {
  const res = await t.call('POST', '/api/goals', weightGoal)
  assert.equal(res.status, 201)
  assert.deepEqual(res.body, { ...weightGoal, completed: false, completedAt: null })
  await t.call('POST', '/api/goals', { id: 'g2', type: 'strength', target: 100, exercise: ' Bench  Press ', createdAt: NOW })
  const list = await t.call('GET', '/api/goals')
  assert.deepEqual(list.body.map((g) => g.id), ['g1', 'g2'])
  assert.equal(list.body[1].exercise, 'Bench Press')
})

test('rejects bad type, target, exercise, wrong types and duplicate id', async () => {
  const bad = await t.call('POST', '/api/goals', { id: 'x', type: 'nope', target: 1 })
  assert.equal(bad.body.error.code, 'VALIDATION_ERROR')
  assert.ok((await t.call('POST', '/api/goals', { id: 'x', type: 'workouts', target: 99 })).body.error.details.target)
  assert.ok((await t.call('POST', '/api/goals', { id: 'x', type: 'strength', target: 50, exercise: '' })).body.error.details.exercise)
  assert.equal((await t.call('POST', '/api/goals', { id: 'x', type: 'weight', target: '75' })).status, 400)
  assert.equal((await t.call('POST', '/api/goals', weightGoal)).status, 409)
})

test('update to complete and reopen, type and baseline stay fixed', async () => {
  const done = await t.call('PUT', '/api/goals/g1', { ...weightGoal, baselineKg: 50, completed: true, completedAt: NOW })
  assert.equal(done.body.completed, true)
  assert.equal(done.body.completedAt, NOW)
  assert.equal(done.body.baselineKg, 90)
  const reopened = await t.call('PUT', '/api/goals/g1', { ...weightGoal, completed: false, completedAt: null })
  assert.equal(reopened.body.completedAt, null)
  assert.equal((await t.call('PUT', '/api/goals/g1', { ...weightGoal, type: 'workouts', target: 3 })).status, 400)
  assert.equal((await t.call('PUT', '/api/goals/none', weightGoal)).status, 404)
})

test('delete', async () => {
  assert.equal((await t.call('DELETE', '/api/goals/g2')).status, 204)
  assert.equal((await t.call('DELETE', '/api/goals/g2')).status, 404)
})
