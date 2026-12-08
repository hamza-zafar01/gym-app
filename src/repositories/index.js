import { createApiClient } from '../api/client.js'
import { createApiRepositories } from './apiRepositories.js'
import { createLocalRepositories } from './localRepositories.js'

// 'local' (default) or 'api', from VITE_DATA_SOURCE.
export const DATA_SOURCE = import.meta.env?.VITE_DATA_SOURCE === 'api' ? 'api' : 'local'

export const createRepositories = (source = DATA_SOURCE) =>
  source === 'api' ? createApiRepositories(createApiClient()) : createLocalRepositories()

// The app-wide instance the hooks use. One instance, so the API snapshots survive remounts.
export const repositories = createRepositories()
