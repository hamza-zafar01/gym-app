import { EMPTY_PROFILE, cleanProfileName } from '../utils/profile.js'
import { useCollection } from './useCollection.js'

// Owns the profile (display name): state + repository sync.
export function useProfile() {
  const { data: profile, commit, reload } = useCollection('profile', EMPTY_PROFILE)

  return {
    profile,
    setName: (name) => commit((p) => ({ ...p, name: cleanProfileName(name) })),
    reload,
  }
}
