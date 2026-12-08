import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer } from './helpers.js'

let t
before(async () => { t = await startTestServer() })
after(() => t.stop())

test('profile is empty until set', async () => {
  const res = await t.call('GET', '/api/profile')
  assert.deepEqual(res.body, { name: '' })
})

test('PUT cleans and stores the name', async () => {
  const put = await t.call('PUT', '/api/profile', { name: '  Sam   Lee ' })
  assert.equal(put.status, 200)
  assert.deepEqual(put.body, { name: 'Sam Lee' })
  assert.deepEqual((await t.call('GET', '/api/profile')).body, { name: 'Sam Lee' })
})

test('PUT rejects a non-text name', async () => {
  const res = await t.call('PUT', '/api/profile', { name: 5 })
  assert.equal(res.status, 400)
  assert.equal(res.body.error.code, 'VALIDATION_ERROR')
})
