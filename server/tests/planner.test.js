import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer } from './helpers.js'

let t
before(async () => { t = await startTestServer() })
after(() => t.stop())

const plan = (id, day = 'Monday') => ({
  id, day, name: ' Push ', muscle: 'Chest',
  exercises: [{ id: `${id}-e1`, name: ' Bench ', sets: 3, reps: 8, weightKg: 60 }],
})

test('create trims text, keeps ids and array order', async () => {
  const a = await t.call('POST', '/api/planner', plan('p1'))
  assert.equal(a.status, 201)
  assert.equal(a.body.name, 'Push')
  assert.equal(a.body.exercises[0].name, 'Bench')
  await t.call('POST', '/api/planner', plan('p2'))
  await t.call('POST', '/api/planner', plan('p3', 'Tuesday'))
  const list = await t.call('GET', '/api/planner')
  assert.deepEqual(list.body.map((p) => p.id), ['p1', 'p2', 'p3'])
  assert.equal(list.body[0].exercises[0].id, 'p1-e1')
  assert.equal(list.body[0]._id, undefined)
})

test('rejects invalid plans', async () => {
  const noEx = await t.call('POST', '/api/planner', { ...plan('x'), exercises: [] })
  assert.ok(noEx.body.error.details.exercises)
  const badDay = await t.call('POST', '/api/planner', { ...plan('x'), day: 'Funday' })
  assert.ok(badDay.body.error.details.day)
  const badSets = await t.call('POST', '/api/planner', {
    ...plan('x'), exercises: [{ id: 'e', name: 'Squat', sets: 0, reps: 5 }],
  })
  assert.equal(badSets.status, 400)
  const wrongType = await t.call('POST', '/api/planner', { ...plan('x'), exercises: [{ id: 'e', name: 'S', sets: '3', reps: 5 }] })
  assert.equal(wrongType.status, 400)
  assert.equal((await t.call('POST', '/api/planner', plan('p1'))).status, 409)
})

test('update keeps position; delete removes', async () => {
  const put = await t.call('PUT', '/api/planner/p1', { ...plan('p1'), name: 'Pull', day: 'Friday' })
  assert.equal(put.body.name, 'Pull')
  assert.equal((await t.call('GET', '/api/planner')).body[0].id, 'p1')
  assert.equal((await t.call('PUT', '/api/planner/none', plan('none'))).status, 404)
  assert.equal((await t.call('DELETE', '/api/planner/p2')).status, 204)
  assert.equal((await t.call('DELETE', '/api/planner/p2')).status, 404)
})
