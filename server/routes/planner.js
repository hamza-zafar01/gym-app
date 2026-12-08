import { Router } from 'express'
import { Plan } from '../models/plan.js'
import { planToForm, formToPlanFields, validatePlanForm } from '../../src/utils/planner.js'
import { isPlainObject, notFoundError, validationError, httpError } from '../httpError.js'

export const plannerRouter = Router()

const MAX_ID_LENGTH = 64
const MAX_PLANS = 500
const MAX_EXERCISES = 50
const MAX_NAME_LENGTH = 100

const toDto = (p) => ({
  id: p.clientId,
  day: p.day,
  name: p.name,
  muscle: p.muscle,
  exercises: p.exercises.map((e) => ({ id: e.id, name: e.name, sets: e.sets, reps: e.reps, weightKg: e.weightKg })),
})

const validId = (id) => typeof id === 'string' && id.length > 0 && id.length <= MAX_ID_LENGTH

// Type guard, then the form validator. Returns the clean plan fields (no id).
function parsePlan(body) {
  if (!isPlainObject(body)) throw validationError({ body: 'Expected an object.' })
  const { day, name, muscle, exercises } = body
  if (typeof day !== 'string' || typeof name !== 'string' || typeof muscle !== 'string') {
    throw validationError({ body: 'day, name and muscle must be text.' })
  }
  if (!Array.isArray(exercises)) throw validationError({ exercises: 'Must be a list.' })
  if (exercises.length > MAX_EXERCISES) throw validationError({ exercises: `At most ${MAX_EXERCISES} exercises.` })
  if (name.trim().length > MAX_NAME_LENGTH) throw validationError({ name: `Under ${MAX_NAME_LENGTH} characters.` })
  const ids = new Set()
  for (const ex of exercises) {
    const ok =
      isPlainObject(ex) && validId(ex.id) && typeof ex.name === 'string' && typeof ex.sets === 'number' &&
      typeof ex.reps === 'number' && (ex.weightKg === undefined || typeof ex.weightKg === 'number')
    if (!ok || ids.has(ex.id) || ex.name.trim().length > MAX_NAME_LENGTH) {
      throw validationError({ exercises: 'Each exercise needs a unique id, name, sets and reps.' })
    }
    ids.add(ex.id)
  }

  const form = planToForm({ day, name, muscle, exercises: exercises.map((e) => ({ ...e, weightKg: e.weightKg ?? 0 })) })
  const { isValid, errors } = validatePlanForm(form)
  if (!isValid) throw validationError(errors)
  return formToPlanFields(form)
}

plannerRouter.get('/', async (req, res) => {
  res.json((await Plan.find().sort({ seq: 1 }).lean()).map(toDto))
})

plannerRouter.post('/', async (req, res) => {
  if (!validId(req.body?.id)) {
    throw validationError({ id: 'A client id (text, up to 64 characters) is required.' })
  }
  const fields = parsePlan(req.body)
  if (await Plan.exists({ clientId: req.body.id })) throw httpError(409, 'CONFLICT', 'That id already exists.')
  if ((await Plan.countDocuments()) >= MAX_PLANS) throw httpError(400, 'LIMIT_REACHED', 'Too many planned workouts.')
  const last = await Plan.findOne().sort({ seq: -1 }).lean()
  const doc = await Plan.create({ clientId: req.body.id, ...fields, seq: (last?.seq ?? 0) + 1 })
  res.status(201).json(toDto(doc))
})

// Keeps the plan's place in the order; only its fields change.
plannerRouter.put('/:id', async (req, res) => {
  if (!(await Plan.exists({ clientId: req.params.id }))) throw notFoundError('Planned workout')
  const fields = parsePlan(req.body)
  const doc = await Plan.findOneAndUpdate(
    { clientId: req.params.id },
    { $set: fields },
    { returnDocument: 'after' },
  ).lean()
  res.json(toDto(doc))
})

plannerRouter.delete('/:id', async (req, res) => {
  const { deletedCount } = await Plan.deleteOne({ clientId: req.params.id })
  if (!deletedCount) throw notFoundError('Planned workout')
  res.status(204).end()
})
