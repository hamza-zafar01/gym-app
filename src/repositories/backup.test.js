import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalRepositories } from './localRepositories.js'
import { loadEverything, replaceEverything, isEmptyData } from './backup.js'

const memory = () => {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) }
}

test('replaceEverything writes every collection and loadEverything reads it back', async () => {
  const repos = createLocalRepositories(memory())
  assert.ok(isEmptyData(await loadEverything(repos)))
  const data = await loadEverything(repos)
  data.profile = { name: 'Sam' }
  assert.equal(await replaceEverything(repos, data), true)
  const back = await loadEverything(repos)
  assert.equal(back.profile.name, 'Sam')
  assert.equal(isEmptyData(back), false)
})

test('replaceEverything returns false when a save fails', async () => {
  const repos = createLocalRepositories(memory())
  const data = await loadEverything(repos)
  repos.goals.save = async () => { throw new Error('nope') }
  assert.equal(await replaceEverything(repos, data), false)
})
