import { loadEnv } from './config/env.js'
import { connectDb } from './config/db.js'
import mongoose from 'mongoose'
import { createApp } from './app.js'

try {
  const { mongodbUri, port, isProduction } = loadEnv()
  await connectDb(mongodbUri)
  const server = createApp({ serveClient: isProduction }).listen(port, () => {
    console.log(`FitTrack server ready on http://localhost:${port} (MongoDB connected)`)
  })
  // Finish in-flight requests, then close the DB, on Ctrl+C or a platform stop.
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => mongoose.disconnect().then(() => process.exit(0))))
  }
} catch (err) {
  console.error(`Server not started: ${err.message}`)
  process.exit(1)
}
