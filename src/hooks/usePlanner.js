import { addPlan, updatePlan, deletePlan } from '../utils/planner.js'
import { useCollection } from './useCollection.js'

// Owns the planned workouts: state + CRUD + repository sync.
export function usePlanner() {
  const { data: plans, commit, ...rest } = useCollection('planner', [])

  return {
    plans,
    ...rest,
    add: (fields) => commit((list) => addPlan(list, fields)),
    update: (id, fields) => commit((list) => updatePlan(list, id, fields)),
    remove: (id) => commit((list) => deletePlan(list, id)),
  }
}
