// Shared helper for calling the backend API. Every page and provider uses this
// instead of calling fetch() directly.
//
//   const hikes = await api('/api/group-hikes')
//   const hike  = await api('/api/group-hikes/3/join', { method: 'POST' })
//   await api('/api/auth/login', { method: 'POST', body: { email, password } })
//
// It adds the API address, sends/reads JSON, adds the login token, and throws
// an Error with the server's message when the request fails, so callers can
// show it:  catch (err) { setError(err.message) }

// Set VITE_API_URL in a .env file (or on the hosting site) to the deployed API.
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

const TOKEN_KEY = 'token'

// The login token is kept in localStorage so the user stays logged in after a refresh.
// (Tala's AuthProvider calls setToken after login and clearToken on logout.)
export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // Storage blocked (e.g. private mode): the user stays logged in until refresh
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Nothing to clear
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    // The request never reached the server (offline, or the API is down)
    throw new Error('Can’t reach the server. Check your connection and try again.')
  }

  // 204 No Content has no body
  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`)
  }
  return data
}
