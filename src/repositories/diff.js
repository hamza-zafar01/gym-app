// Pure: compare two record lists by id. Records are plain JSON, so JSON.stringify is a fair equality.
export function diffById(prev, next) {
  const before = new Map(prev.map((r) => [r.id, r]))
  const afterIds = new Set(next.map((r) => r.id))
  return {
    created: next.filter((r) => !before.has(r.id)),
    updated: next.filter((r) => before.has(r.id) && JSON.stringify(before.get(r.id)) !== JSON.stringify(r)),
    deleted: prev.filter((r) => !afterIds.has(r.id)),
  }
}
