import { Router } from 'express'
import { WeightEntry, WeightSettings } from '../models/weight.js'
import { validateEntryForm, validateGoalsForm } from '../../src/utils/weight.js'
import { isPlainObject, notFoundError, validationError, httpError } from '../httpError.js'

export const weightRouter = Router()

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_ID_LENGTH = 64
const MAX_ENTRIES = 20000

const entryDto = (e) => ({ id: e.clientId, date: e.date, weightKg: e.weightKg })
const settingsDto = (s) => ({ startingKg: s?.startingKg ?? null, targetKg: s?.targetKg ?? null })

// Client `today` is local time, so the server allows one day of drift.
function todayWithTolerance(now = new Date()) {
  const t = new Date(now.getTime() + 24 * 60 * 60 * 1000)
  return t.toISOString().slice(0, 10)
}

// Type guard, then the same validator the form uses. Returns { date, weightKg }.
function parseEntry(body, entries, ignoreId) {
  if (!isPlainObject(body)) throw validationError({ body: 'Expected an object.' })
  if (typeof body.date !== 'string' || !DATE_RE.test(body.date)) throw validationError({ date: 'Pick a date.' })
  if (typeof body.weightKg !== 'number') throw validationError({ weightKg: 'Enter a number.' })
  const { isValid, errors } = validateEntryForm(
    { date: body.date, weight: String(body.weightKg) },
    entries,
    todayWithTolerance(),
    ignoreId,
  )
  if (!isValid) throw validationError({ date: errors.date, weightKg: errors.weight })
  return { date: body.date, weightKg: body.weightKg }
}

const allEntries = () => WeightEntry.find().sort({ seq: 1 }).lean()
const asClientEntries = (docs) => docs.map(entryDto)

// Whole snapshot in the shape the client hook uses: { entries, startingKg, targetKg }.
weightRouter.get('/', async (req, res) => {
  const [entries, settings] = await Promise.all([allEntries(), WeightSettings.findOne({ key: 'main' }).lean()])
  res.json({ entries: asClientEntries(entries), ...settingsDto(settings) })
})

weightRouter.post('/entries', async (req, res) => {
  const body = req.body
  if (!isPlainObject(body) || typeof body.id !== 'string' || !body.id || body.id.length > MAX_ID_LENGTH) {
    throw validationError({ id: 'A client id (text, up to 64 characters) is required.' })
  }
  const existing = await allEntries()
  if (existing.length >= MAX_ENTRIES) throw httpError(400, 'LIMIT_REACHED', 'Too many entries.')
  if (existing.some((e) => e.clientId === body.id)) throw httpError(409, 'CONFLICT', 'That id already exists.')
  const fields = parseEntry(body, asClientEntries(existing), null)
  const seq = existing.length ? existing[existing.length - 1].seq + 1 : 1
  const doc = await WeightEntry.create({ clientId: body.id, ...fields, seq })
  res.status(201).json(entryDto(doc))
})

weightRouter.put('/entries/:id', async (req, res) => {
  const existing = await allEntries()
  const current = existing.find((e) => e.clientId === req.params.id)
  if (!current) throw notFoundError('Entry')
  const fields = parseEntry(req.body, asClientEntries(existing), req.params.id)
  const doc = await WeightEntry.findOneAndUpdate(
    { clientId: req.params.id },
    { $set: fields },
    { returnDocument: 'after' },
  ).lean()
  res.json(entryDto(doc))
})

weightRouter.delete('/entries/:id', async (req, res) => {
  const { deletedCount } = await WeightEntry.deleteOne({ clientId: req.params.id })
  if (!deletedCount) throw notFoundError('Entry')
  res.status(204).end()
})

// Starting/target weight; null clears a value.
weightRouter.put('/settings', async (req, res) => {
  const body = req.body
  if (!isPlainObject(body)) throw validationError({ body: 'Expected an object.' })
  const set = {}
  for (const key of ['startingKg', 'targetKg']) {
    if (!(key in body)) continue
    const v = body[key]
    if (v !== null && typeof v !== 'number') throw validationError({ [key]: 'Enter a number or null.' })
    set[key] = v
  }
  const text = (v) => (v === null || v === undefined ? '' : String(v))
  const { isValid, errors } = validateGoalsForm({ startingKg: text(set.startingKg), targetKg: text(set.targetKg) })
  if (!isValid) throw validationError(errors)
  const doc = await WeightSettings.findOneAndUpdate(
    { key: 'main' },
    { $set: set },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ).lean()
  res.json(settingsDto(doc))
})
