import { Router } from 'express'
import { Workout } from '../models/workout.js'
import { workoutToForm, formToWorkoutFields } from '../../src/utils/workoutModel.js'
import { validateWorkoutForm } from '../../src/utils/workoutValidation.js'
import { isPlainObject, notFoundError, validationError, httpError } from '../httpError.js'

export const workoutsRouter = Router()

const MAX_ID_LENGTH = 64
const MAX_WORKOUTS = 20000
const MAX_EXERCISES = 100
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const ISO_RE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/

const toDto = (w) => ({
  id: w.clientId,
  date: w.date,
  name: w.name,
  exercises: w.exercises.map((e) => ({ id: e.id, name: e.name, sets: e.sets, reps: e.reps, weightKg: e.weightKg })),
  notes: w.notes,
  createdAt: w.createdAt,
  updatedAt: w.updatedAt,
})

const validId = (id) => typeof id === 'string' && id.length > 0 && id.length <= MAX_ID_LENGTH
const isIso = (v) => typeof v === 'string' && ISO_RE.test(v)

// Type guard, then the form validator. Returns the clean workout fields (no id or timestamps).
function parseWorkout(body) {
  if (!isPlainObject(body)) throw validationError({ body: 'Expected an object.' })
  const { date, name, exercises } = body
  const notes = body.notes ?? ''
  if (typeof date !== 'string' || !DATE_RE.test(date)) throw validationError({ date: 'Choose the workout date.' })
  if (typeof name !== 'string' || typeof notes !== 'string') throw validationError({ body: 'name and notes must be text.' })
  if (!Array.isArray(exercises)) throw validationError({ exercises: 'Must be a list.' })
  if (exercises.length > MAX_EXERCISES) throw validationError({ exercises: `At most ${MAX_EXERCISES} exercises.` })
  const ids = new Set()
  for (const e of exercises) {
    const ok =
      isPlainObject(e) && validId(e.id) && typeof e.name === 'string' && typeof e.sets === 'number' &&
      typeof e.reps === 'number' && typeof e.weightKg === 'number'
    if (!ok || ids.has(e.id)) {
      throw validationError({ exercises: 'Each exercise needs a unique id, name, sets, reps and weightKg.' })
    }
    ids.add(e.id)
  }

  const form = workoutToForm({ date, name, notes, exercises })
  const { isValid, errors } = validateWorkoutForm(form)
  if (!isValid) throw validationError(errors)
  return formToWorkoutFields(form)
}

workoutsRouter.get('/', async (req, res) => {
  res.json((await Workout.find().sort({ seq: 1 }).lean()).map(toDto))
})

workoutsRouter.post('/', async (req, res) => {
  if (!validId(req.body?.id)) {
    throw validationError({ id: 'A client id (text, up to 64 characters) is required.' })
  }
  const fields = parseWorkout(req.body)
  for (const key of ['createdAt', 'updatedAt']) {
    if (req.body[key] !== undefined && !isIso(req.body[key])) throw validationError({ [key]: 'Must be an ISO date.' })
  }
  if (await Workout.exists({ clientId: req.body.id })) throw httpError(409, 'CONFLICT', 'That id already exists.')
  if ((await Workout.countDocuments()) >= MAX_WORKOUTS) throw httpError(400, 'LIMIT_REACHED', 'Too many workouts.')
  const now = new Date().toISOString()
  const createdAt = req.body.createdAt ?? now
  const last = await Workout.findOne().sort({ seq: -1 }).lean()
  const doc = await Workout.create({
    clientId: req.body.id,
    ...fields,
    createdAt,
    updatedAt: req.body.updatedAt ?? createdAt,
    seq: (last?.seq ?? 0) + 1,
  })
  res.status(201).json(toDto(doc))
})

// createdAt never changes; updatedAt is the client's value or now.
workoutsRouter.put('/:id', async (req, res) => {
  if (!(await Workout.exists({ clientId: req.params.id }))) throw notFoundError('Workout')
  const fields = parseWorkout(req.body)
  if (req.body.updatedAt !== undefined && !isIso(req.body.updatedAt)) {
    throw validationError({ updatedAt: 'Must be an ISO date.' })
  }
  const doc = await Workout.findOneAndUpdate(
    { clientId: req.params.id },
    { $set: { ...fields, updatedAt: req.body.updatedAt ?? new Date().toISOString() } },
    { returnDocument: 'after' },
  ).lean()
  res.json(toDto(doc))
})

workoutsRouter.delete('/:id', async (req, res) => {
  const { deletedCount } = await Workout.deleteOne({ clientId: req.params.id })
  if (!deletedCount) throw notFoundError('Workout')
  res.status(204).end()
})
