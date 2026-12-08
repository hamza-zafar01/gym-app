import { loadWorkouts, saveWorkouts } from '../utils/workoutStorage.js'
import { loadGoals, saveGoals } from '../utils/goals.js'
import { loadPlans, savePlans } from '../utils/planner.js'
import { loadWeightData, saveWeightData } from '../utils/weight.js'
import { loadProfile, saveProfile } from '../utils/profile.js'

// Same async interface as the API repositories. save() throws when the browser refuses.
function wrap(load, save, storage) {
  return {
    load: async () => load(storage),
    save: async (data) => {
      if (!save(data, storage)) throw new Error('Could not save to this browser.')
    },
  }
}

export function createLocalRepositories(storage = globalThis.localStorage) {
  return {
    workouts: wrap(loadWorkouts, saveWorkouts, storage),
    goals: wrap(loadGoals, saveGoals, storage),
    planner: wrap(loadPlans, savePlans, storage),
    weight: wrap(loadWeightData, saveWeightData, storage),
    profile: wrap(loadProfile, saveProfile, storage),
  }
}
