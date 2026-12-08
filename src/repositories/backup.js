// Whole-dataset helpers over the repositories, so Export/Import and migration work for local and API data.
const NAMES = ['workouts', 'planner', 'weight', 'goals', 'profile']

export async function loadEverything(repos) {
  const entries = await Promise.all(NAMES.map(async (n) => [n, await repos[n].load()]))
  return Object.fromEntries(entries)
}

// Replaces everything with `data`. Each save diffs against what load() just returned.
// Returns true only if every collection saved; on failure it tries to put the previous data back.
export async function replaceEverything(repos, data) {
  let previous
  try {
    previous = await loadEverything(repos)
    for (const n of NAMES) await repos[n].save(data[n])
    return true
  } catch {
    if (previous) {
      for (const n of NAMES) await repos[n].save(previous[n]).catch(() => {})
    }
    return false
  }
}

export const isEmptyData = (data) =>
  data.workouts.length === 0 && data.planner.length === 0 && data.goals.length === 0 &&
  data.weight.entries.length === 0 && data.weight.startingKg === null && data.weight.targetKg === null &&
  !data.profile.name
