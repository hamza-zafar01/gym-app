import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer } from './helpers.js'

let t
before(async () => { t = await startTestServer() })
after(() => t.stop())

test('starts empty', async () => {
  const res = await t.call('GET', '/api/weight')
  assert.deepEqual(res.body, { entries: [], startingKg: null, targetKg: null })
})

test('create keeps the client id and insertion order', async () => {
  const a = await t.call('POST', '/api/weight/entries', { id: 'b', date: '2024-02-01', weightKg: 80 })
  const b = await t.call('POST', '/api/weight/entries', { id: 'a', date: '2024-01-01', weightKg: 81 })
  assert.equal(a.status, 201)
  assert.deepEqual(b.body, { id: 'a', date: '2024-01-01', weightKg: 81 })
  const all = await t.call('GET', '/api/weight')
  assert.deepEqual(all.body.entries.map((e) => e.id), ['b', 'a'])
})

test('rejects duplicate date, bad weight, future date and duplicate id', async () => {
  const dupDate = await t.call('POST', '/api/weight/entries', { id: 'c', date: '2024-01-01', weightKg: 80 })
  assert.equal(dupDate.status, 400)
  assert.ok(dupDate.body.error.details.date)
  const low = await t.call('POST', '/api/weight/entries', { id: 'c', date: '2024-03-01', weightKg: 5 })
  assert.ok(low.body.error.details.weightKg)
  const future = await t.call('POST', '/api/weight/entries', { id: 'c', date: '2999-01-01', weightKg: 80 })
  assert.ok(future.body.error.details.date)
  const dupId = await t.call('POST', '/api/weight/entries', { id: 'a', date: '2024-04-01', weightKg: 80 })
  assert.equal(dupId.status, 409)
  const wrongType = await t.call('POST', '/api/weight/entries', { id: 'c', date: '2024-03-01', weightKg: '80' })
  assert.equal(wrongType.status, 400)
})

test('update and delete', async () => {
  const put = await t.call('PUT', '/api/weight/entries/a', { date: '2024-01-01', weightKg: 79.5 })
  assert.equal(put.body.weightKg, 79.5)
  assert.equal((await t.call('PUT', '/api/weight/entries/zzz', { date: '2024-05-01', weightKg: 80 })).status, 404)
  assert.equal((await t.call('DELETE', '/api/weight/entries/a')).status, 204)
  assert.equal((await t.call('DELETE', '/api/weight/entries/a')).status, 404)
})

test('settings set, partially update and clear', async () => {
  const set = await t.call('PUT', '/api/weight/settings', { startingKg: 90, targetKg: 75 })
  assert.deepEqual(set.body, { startingKg: 90, targetKg: 75 })
  const partial = await t.call('PUT', '/api/weight/settings', { targetKg: null })
  assert.deepEqual(partial.body, { startingKg: 90, targetKg: null })
  assert.equal((await t.call('PUT', '/api/weight/settings', { targetKg: 1 })).status, 400)
})
