import { addWorkout, updateWorkout, deleteWorkout } from '../utils/workoutOperations.js'
import { useCollection } from './useCollection.js'

// Owns the workout list: state + CRUD + repository sync.
export function useWorkouts() {
  const { data: workouts, commit, ...rest } = useCollection('workouts', [])

  return {
    workouts,
    ...rest,
    add: (fields) => commit((list) => addWorkout(list, fields)),
    update: (id, fields) => commit((list) => updateWorkout(list, id, fields)),
    remove: (id) => commit((list) => deleteWorkout(list, id)),
  }
}
