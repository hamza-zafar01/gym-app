import { Router } from 'express'
import { Profile } from '../models/profile.js'
import { cleanProfileName } from '../../src/utils/profile.js'
import { isPlainObject, validationError } from '../httpError.js'

export const profileRouter = Router()

const toDto = (doc) => ({ name: doc?.name ?? '' })

profileRouter.get('/', async (req, res) => {
  res.json(toDto(await Profile.findOne({ key: 'main' }).lean()))
})

profileRouter.put('/', async (req, res) => {
  if (!isPlainObject(req.body) || typeof req.body.name !== 'string') {
    throw validationError({ name: 'Name must be text.' })
  }
  const name = cleanProfileName(req.body.name)
  const doc = await Profile.findOneAndUpdate(
    { key: 'main' },
    { $set: { name } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ).lean()
  res.json(toDto(doc))
})
