import { Router } from 'express'
import { Workout } from '../models/workout.js'
import { Goal } from '../models/goal.js'
import { WeightEntry, WeightSettings } from '../models/weight.js'
import { buildProgress } from '../../src/utils/progress.js'
import { weeklyActivity, workoutStreak, recentWorkouts, weeklyGoal, topRecords } from '../../src/utils/dashboard.js'
import { validationError } from '../httpError.js'

export const statsRouter = Router()

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

// The client's local "today", so weeks and streaks follow the user's calendar, not the server's.
function todayFrom(query) {
  const today = query.today
  if (typeof today !== 'string' || !DATE_RE.test(today) || Number.isNaN(Date.parse(today))) {
    throw validationError({ today: 'Pass ?today=YYYY-MM-DD.' })
  }
  return today
}

async function load() {
  const [workouts, goals, entries, settings] = await Promise.all([
    Workout.find().sort({ seq: 1 }).lean(),
    Goal.find().sort({ seq: 1 }).lean(),
    WeightEntry.find().sort({ seq: 1 }).lean(),
    WeightSettings.findOne({ key: 'main' }).lean(),
  ])
  return {
    workouts: workouts.map((w) => ({ ...w, id: w.clientId })),
    goals: goals.map((g) => ({ ...g, id: g.clientId })),
    weightData: {
      entries: entries.map((e) => ({ id: e.clientId, date: e.date, weightKg: e.weightKg })),
      startingKg: settings?.startingKg ?? null,
      targetKg: settings?.targetKg ?? null,
    },
  }
}

statsRouter.get('/progress', async (req, res) => {
  const today = todayFrom(req.query)
  const { workouts, weightData } = await load()
  res.json(buildProgress(workouts, weightData, today))
})

// Dates are returned as ISO strings; the client formats them for its locale.
statsRouter.get('/dashboard', async (req, res) => {
  const today = todayFrom(req.query)
  const { workouts, goals, weightData } = await load()
  res.json({
    weeklyActivity: weeklyActivity(workouts, today),
    streak: workoutStreak(workouts, today),
    recentWorkouts: recentWorkouts(workouts).map(({ clientId: _c, seq: _s, _id, ...w }) => w),
    weeklyGoal: weeklyGoal(goals),
    topRecords: topRecords(workouts),
    weight: buildProgress(workouts, weightData, today).weight,
  })
})
