import { Router } from 'express'
import { Goal } from '../models/goal.js'
import { goalToForm, goalFromForm, validateGoalForm } from '../../src/utils/goals.js'
import { validateKg } from '../../src/utils/weight.js'
import { isPlainObject, notFoundError, validationError, httpError } from '../httpError.js'

export const goalsRouter = Router()

const MAX_ID_LENGTH = 64
const MAX_GOALS = 1000
const ISO_RE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/

const toDto = (g) => ({
  id: g.clientId,
  type: g.type,
  target: g.target,
  exercise: g.exercise,
  baselineKg: g.baselineKg,
  completed: g.completed,
  completedAt: g.completedAt,
  createdAt: g.createdAt,
})

const isIso = (v) => typeof v === 'string' && ISO_RE.test(v)

// Type guard, then the form validator. Returns the clean goal fields (no id).
function parseGoal(body) {
  if (!isPlainObject(body)) throw validationError({ body: 'Expected an object.' })
  const details = {}
  if (typeof body.type !== 'string') details.type = 'Pick a goal type.'
  if (typeof body.target !== 'number') details.target = 'Enter a number.'
  if (body.exercise !== undefined && typeof body.exercise !== 'string') details.exercise = 'Must be text.'
  if (body.baselineKg !== undefined && body.baselineKg !== null && typeof body.baselineKg !== 'number') {
    details.baselineKg = 'Must be a number or null.'
  }
  if (body.completed !== undefined && typeof body.completed !== 'boolean') details.completed = 'Must be true or false.'
  if (body.completedAt != null && !isIso(body.completedAt)) details.completedAt = 'Must be an ISO date.'
  if (body.createdAt !== undefined && !isIso(body.createdAt)) details.createdAt = 'Must be an ISO date.'
  if (Object.keys(details).length) throw validationError(details)

  const form = goalToForm({ type: body.type, target: body.target, exercise: body.exercise ?? '' })
  const { isValid, errors } = validateGoalForm(form)
  if (!isValid) throw validationError(errors)
  if (body.baselineKg != null && validateKg(body.baselineKg)) {
    throw validationError({ baselineKg: validateKg(body.baselineKg) })
  }

  return {
    ...goalFromForm(form),
    baselineKg: body.type === 'weight' ? (body.baselineKg ?? null) : null,
    completed: body.completed ?? false,
    completedAt: body.completed ? (body.completedAt ?? null) : null,
    createdAt: body.createdAt ?? new Date().toISOString(),
  }
}

goalsRouter.get('/', async (req, res) => {
  res.json((await Goal.find().sort({ seq: 1 }).lean()).map(toDto))
})

goalsRouter.post('/', async (req, res) => {
  const id = req.body?.id
  if (typeof id !== 'string' || !id || id.length > MAX_ID_LENGTH) {
    throw validationError({ id: 'A client id (text, up to 64 characters) is required.' })
  }
  const fields = parseGoal(req.body)
  if (await Goal.exists({ clientId: id })) throw httpError(409, 'CONFLICT', 'That id already exists.')
  const last = await Goal.findOne().sort({ seq: -1 }).lean()
  if (last && (await Goal.countDocuments()) >= MAX_GOALS) throw httpError(400, 'LIMIT_REACHED', 'Too many goals.')
  const doc = await Goal.create({ clientId: id, ...fields, seq: (last?.seq ?? 0) + 1 })
  res.status(201).json(toDto(doc))
})

// Replaces the goal's fields; the type is fixed once created.
goalsRouter.put('/:id', async (req, res) => {
  const current = await Goal.findOne({ clientId: req.params.id }).lean()
  if (!current) throw notFoundError('Goal')
  const fields = parseGoal(req.body)
  if (fields.type !== current.type) throw validationError({ type: "A goal's type can't change." })
  const doc = await Goal.findOneAndUpdate(
    { clientId: req.params.id },
    { $set: { ...fields, baselineKg: current.baselineKg, createdAt: current.createdAt } },
    { returnDocument: 'after' },
  ).lean()
  res.json(toDto(doc))
})

goalsRouter.delete('/:id', async (req, res) => {
  const { deletedCount } = await Goal.deleteOne({ clientId: req.params.id })
  if (!deletedCount) throw notFoundError('Goal')
  res.status(204).end()
})
