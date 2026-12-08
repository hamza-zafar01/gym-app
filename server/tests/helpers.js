import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createApp } from '../app.js'

// Starts an in-memory MongoDB and the app on a random port.
export async function startTestServer() {
  const mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri())
  const server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const base = `http://127.0.0.1:${server.address().port}`

  async function call(method, path, body) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null }
  }

  async function stop() {
    server.close()
    await mongoose.disconnect()
    await mongod.stop()
  }
  return { call, stop }
}
