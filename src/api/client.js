// Thin fetch wrapper for the Express API. Pure: fetch is injected so it runs in plain Node.
export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status // 0 = never reached the server
    this.code = code
    this.details = details
  }
}

export function createApiClient({ fetch = globalThis.fetch, baseUrl = '/api' } = {}) {
  async function request(method, path, body) {
    let res
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new ApiError(0, 'NETWORK', 'Could not reach the server.')
    }
    if (res.status === 204) return null
    let data = null
    try {
      data = await res.json()
    } catch {
      // empty or non-JSON body: handled below
    }
    if (!res.ok) {
      const e = data?.error
      throw new ApiError(res.status, e?.code ?? 'HTTP_ERROR', e?.message ?? `Request failed (${res.status}).`, e?.details ?? null)
    }
    return data
  }

  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    put: (path, body) => request('PUT', path, body),
    del: (path) => request('DELETE', path),
  }
}
