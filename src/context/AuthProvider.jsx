import { useEffect, useState } from 'react'
import { api, clearToken, getToken, setToken } from '../api/client'
import { AuthContext } from './AuthContext'

// Keeps the logged-in user in React state. Accounts live in the database:
// login and register ask the API, which sends back a JWT. The token is saved
// in localStorage (see api/client.js), so a refresh keeps the user logged in.
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  // True while we check a saved token after the page loads. Pages that need
  // an account wait for this instead of sending the user to Login too early.
  const [checking, setChecking] = useState(() => Boolean(getToken()))

  // On page load: if a token was saved, ask the API who it belongs to.
  // An expired or invalid token is thrown away.
  useEffect(() => {
    if (!getToken()) return
    api('/api/auth/me')
      .then(setCurrentUser)
      .catch(() => clearToken())
      .finally(() => setChecking(false))
  }, [])

  // Saves the token and user that login/register send back
  function startSession({ token, user }) {
    setToken(token)
    setCurrentUser(user)
  }

  // login / register return '' on success, or the error message to show
  async function login(email, password) {
    try {
      startSession(await api('/api/auth/login', { method: 'POST', body: { email, password } }))
      return ''
    } catch (err) {
      return err.message
    }
  }

  // Creates the account and logs the user in straight away
  async function register({ name, email, password }) {
    try {
      startSession(await api('/api/auth/register', { method: 'POST', body: { name, email, password } }))
      return ''
    } catch (err) {
      return err.message
    }
  }

  function logout() {
    clearToken()
    setCurrentUser(null)
  }

  // Account page: change name, email and/or password (send only what changed).
  // Returns '' on success or the error message to show.
  async function updateAccount(changes) {
    try {
      setCurrentUser(await api('/api/users/me', { method: 'PUT', body: changes }))
      return ''
    } catch (err) {
      return err.message
    }
  }

  // Account page: delete the account, then log out
  async function deleteAccount() {
    try {
      await api('/api/users/me', { method: 'DELETE' })
      logout()
      return ''
    } catch (err) {
      return err.message
    }
  }

  return (
    <AuthContext.Provider
      value={{ currentUser, checking, login, logout, register, updateAccount, deleteAccount }}
    >
      {children}
    </AuthContext.Provider>
  )
}
