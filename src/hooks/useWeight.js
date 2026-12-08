import { EMPTY_WEIGHT_DATA, addEntry, updateEntry, deleteEntry } from '../utils/weight.js'
import { useCollection } from './useCollection.js'

// Owns the weight data: state + CRUD + repository sync.
export function useWeight() {
  const { data, commit, ...rest } = useCollection('weight', EMPTY_WEIGHT_DATA)

  return {
    data,
    ...rest,
    add: (fields) => commit((d) => ({ ...d, entries: addEntry(d.entries, fields) })),
    update: (id, fields) => commit((d) => ({ ...d, entries: updateEntry(d.entries, id, fields) })),
    remove: (id) => commit((d) => ({ ...d, entries: deleteEntry(d.entries, id) })),
    setGoals: (goals) => commit((d) => ({ ...d, ...goals })),
  }
}
