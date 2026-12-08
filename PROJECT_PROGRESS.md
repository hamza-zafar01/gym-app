# PROJECT_PROGRESS

## Status per phase
| Phase | Status |
|---|---|
| 1 Inspect | Done |
| 2 Backend skeleton | Done (Atlas connected, /api/health returns db: connected) |
| 3 Models and APIs | Done (30 server tests pass; live Atlas curl check not run) |
| 4 API client and adapters | Done (8 new tests, `npm test` 71 pass; hooks not switched yet) |
| 5 Hooks, UI states, migration | Done (`npm test` 73 pass, lint clean, build ok; not exercised in a browser against the API) |
| 6 Hardening and cleanup proposal | Done (31 server tests, lint clean; proposal below is for the user to decide) |
| 7 Local MongoDB connection | Done (live API check passes; `test:server` blocked by full disk, see below) |

## Baseline results (before Phase 2 changes; unchanged after)
- `npm test`: 63 pass, 0 fail
- `npm run lint`: no diagnostics
- `npm run build`: succeeds (existing "chunk larger than 500 kB" warning only)
- `npm run test:server` (new in Phase 2): 8 pass

## Completed work
- Phase 1: inventory of the 5 collections, shape mismatches and risks (see Decisions).
- Phase 2: `server/` skeleton (env config, Mongo connect, `/api/health`, `notFound`, `errorHandler`), scripts `server`, `server:dev`, `test:server`, `.env.example`, `.gitignore` (.env), `.claudeignore`, Vite `/api` proxy, CLAUDE.md backend notes.
- Phase 2 checks: missing `MONGODB_URI`, a wrong scheme and an unresolvable host each exit 1 with a clear message.

- Phase 3: models, routers and tests for profile, weight, goals, planner, workouts, plus `/api/stats/{progress,dashboard}?today=`. `mongodb-memory-server` added (first run downloads ~780 MB mongod). Checks: `npm test` 63 pass, `npm run test:server` 30 pass, lint clean.

- Phase 4: `src/api/client.js` (fetch wrapper, `ApiError` with status 0 = network), `src/repositories/` (`apiRepositories`, `localRepositories`, `index.js` picks by `VITE_DATA_SOURCE`, `diff.js`, tests). Same async `load()`/`save(whole)` interface for both sources; API save diffs against the last-synced snapshot, advances it per successful call (retry resends only the rest), serializes saves; workouts/goals are reversed on load and created oldest-first. Hooks untouched.

- Phase 5: hooks now go through `repositories` (singleton in `repositories/index.js`) via `hooks/useCollection.js` (async load, `status` loading|ready|error, `saveFailed`, `reload`). Pages show `components/LoadStatus.jsx` until ready. `useProgressData` loads the repositories (also async). Export/Import use `repositories/backup.js` (`loadEverything`, `replaceEverything`, `isEmptyData`), so they work for both sources. `components/MigrationBanner.jsx` (API mode only): if the server is empty and localStorage has data, offers a one-time copy; local data is kept.

- Phase 6: server sends `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, no `X-Powered-By` (tested); `server/index.js` shuts down cleanly on SIGINT/SIGTERM. Live Atlas check not possible this session (no `.env`).

- Phase 7 (2026-12-07): created `.env` (`MONGODB_URI=mongodb://localhost:27017/gymtrack`, `PORT=3001`, `VITE_DATA_SOURCE=local`); `.env` is git-ignored (verified). No code change needed: `env.js` accepts `mongodb://`. Local MongoDB 6.0.28 runs as a Windows service. `npm run server` printed "MongoDB connected"; `/api/health` gave `{status:ok, db:connected}`. Live curl check: GET on profile, weight, goals, planner, workouts, stats/dashboard all 200 (empty); profile PUT/GET round trip, weight POST 201 and DELETE 204, bad JSON 400, unknown route 404. Test records were removed afterwards (profile name reset to empty).
- Phase 7 test result: `npm run test:server` = 9 pass, all mongodb-memory-server suites fail. Cause: drive C: has about 39 MB free; mongod aborts with "No space left on device" (error 28) opening WiredTiger in the temp dir. Not a code problem. Using the local 6.0 binary (`MONGOMS_SYSTEM_BINARY`) fails the same way. Frontend `npm test` was not re-run.

## Cleanup proposal (not done: needs the user's decision)
1. `npm audit fix`: mongoose 9.12.1 has a high advisory (sanitizeFilter / sanitizeProjection bypass). Routes don't use either, but the fix is a patch bump.
2. No authentication: anyone who can reach `/api` can read and change all data. Fine for local/single-user; add auth or keep it private before exposing it.
3. Delete `src/pages/CLAUDE.md` (tracked, stray copy of the root file).
4. Once `api` is the default and the data is migrated, remove the local-storage path (`localRepositories`, `*Storage` functions) except what Export/Import and `MigrationBanner` still need.
5. Split the recharts chunk (dynamic import) to clear the 500 kB build warning.
6. Add CORS/rate limiting only if the API is ever served from another origin.

## API (Phase 3)
- `GET/PUT /api/profile` `{name}`.
- `GET /api/weight` returns `{entries, startingKg, targetKg}`; `POST /api/weight/entries`, `PUT|DELETE /api/weight/entries/:id`, `PUT /api/weight/settings` (`null` clears).
- `GET|POST /api/{goals,planner,workouts}`, `PUT|DELETE /api/<name>/:id`. POST needs the client `id` (409 on duplicate). 204 on delete, 404 when missing.
- Lists come back in insertion order (`seq`), not newest first: the client adapter must sort or reverse where hooks relied on prepending (workouts, goals).
- Goals: type, `baselineKg` and `createdAt` are fixed after create. Workouts: `createdAt` fixed, `updatedAt` from client or now.

## Pending work
- Phases 4 to 6 per the brief.
- Free disk space on C:, then re-run `npm run test:server`.

## Decisions
- Express 5, ESM, server imports pure utils from `../src/utils/`: project is `"type": "module"`.
- Hosting: MongoDB Atlas (user choice). Tests will use mongodb-memory-server.
- Client keeps generating ids; stored as `clientId` (unique index), returned as `id`: hooks stay unchanged.
- Weight = `weightentries` collection plus a singleton settings doc; repository still returns `{entries, startingKg, targetKg}`.
- Disable Mongoose timestamps and nested `_id`: planner/weight responses must keep today's shapes; client workout/goal timestamps are preserved.
- Return records in insertion order (hidden sequence): planner order within a day is array order.
- Repositories keep `load`/`save(whole)`; API `save` diffs against the last-synced snapshot into per-record calls: avoids destructive bulk replace.
- Server validation: convert record to form (`workoutToForm`, `planToForm`, `goalToForm`) and reuse existing validators, plus a type guard and extra limits where the utils have none.
- Weight "not in the future" gets a one-day tolerance on the server: client `today` is local time.
- Stats endpoints reuse `progress.js` / `dashboard.js` and take `?today=`; display formatting (`formatDate`) stays on the client (locale).
- Phase 5 default: `useProgressData` derives from fetched records with the same utils: its shape (raw records) differs from server summaries.
- Pre-existing uncommitted edit to `CLAUDE.md` (persisted-features line) is included in the Phase 2 commit; `src/pages/CLAUDE.md` (identical copy, same edit) is left uncommitted.
- Phase 2: `/api/health` returns `{status, db}` and works without a DB connection so tests need no database.

## Known issues
- `npm run build` chunk-size warning (pre-existing, recharts).
- `src/pages/CLAUDE.md` is a byte-identical copy of the root `CLAUDE.md`: ask the user whether it is intentional.

## Files changed in the latest phase (Phase 5)
New: `src/hooks/useCollection.js`, `src/components/{LoadStatus,MigrationBanner}.jsx`, `src/repositories/{backup,backup.test}.js`.
Edited: all `src/hooks/use*.js`, pages (Dashboard, MyWorkouts, WorkoutPlanner, WeightTracker, MyProgress, MyGoals), `App.jsx`, `DataBackup.jsx`, `utils/appStorage.js` (`makeBackup`), `repositories/index.js`, `CLAUDE.md`, this file.

## Files changed in Phase 4
New: `src/api/client.js`, `src/repositories/{apiRepositories,localRepositories,index,diff}.js`, `src/repositories/repositories.test.js`.
Edited: `CLAUDE.md`, this file.

## Files changed in Phase 3
New: `server/httpError.js`, `server/models/{profile,weight,goal,plan,workout}.js`, `server/routes/{profile,weight,goals,planner,workouts,stats}.js`, `server/tests/{helpers,profile,weight,goals,planner,workouts,stats}.test.js`.
Edited: `server/app.js` (mount routers), `package.json` and `package-lock.json` (devDependency mongodb-memory-server), `CLAUDE.md`.

## Next step
1. Free several GB on C: and re-run `npm run test:server` (expect 31+ pass).
2. Manual browser check: set `VITE_DATA_SOURCE=api` in `.env`, run `npm run server` and `npm run dev`, then use the migration banner to copy localStorage data into local MongoDB.
3. Decide on the cleanup proposal.
