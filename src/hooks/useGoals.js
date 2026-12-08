import { addGoal, updateGoal, completeGoal, reopenGoal, deleteGoal } from '../utils/goals.js'
import { useCollection } from './useCollection.js'

// Owns the goals list: state + CRUD + repository sync.
export function useGoals() {
  const { data: goals, commit, ...rest } = useCollection('goals', [])

  return {
    goals,
    ...rest,
    add: (fields) => commit((list) => addGoal(list, fields)),
    update: (id, fields) => commit((list) => updateGoal(list, id, fields)),
    complete: (id) => commit((list) => completeGoal(list, id)),
    reopen: (id) => commit((list) => reopenGoal(list, id)),
    remove: (id) => commit((list) => deleteGoal(list, id)),
  }
}
