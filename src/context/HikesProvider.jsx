import { useEffect, useState } from 'react'
import { HikesContext } from './HikesContext'
import { useAuth } from './AuthContext'
import { api } from '../api/client'

// Loads the group hikes from the backend and keeps them in React state, so
// every page shows the same up-to-date list.
export function HikesProvider({ children }) {
  const [hikes, setHikes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Hikes the logged-in user has joined, saved with that user's id so a
  // different user (or nobody) never sees someone else's list
  const [joined, setJoined] = useState({ userId: null, ids: [] })
  const { currentUser } = useAuth()
  const joinedIds = currentUser && joined.userId === currentUser.id ? joined.ids : []

  // Fetch all hikes from the API into state (returns a promise)
  function fetchHikes() {
    return api('/api/group-hikes')
      .then((data) => {
        setHikes(data)
        setError('')
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }

  // First load, when the site opens
  useEffect(() => {
    api('/api/group-hikes')
      .then(setHikes)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  // For a "Try again" button after an error
  function loadHikes() {
    setLoading(true)
    setError('')
    return fetchHikes()
  }

  // When someone logs in, load the hikes they have joined
  useEffect(() => {
    if (!currentUser) return
    api('/api/group-hikes/joined')
      .then((ids) => setJoined({ userId: currentUser.id, ids }))
      .catch(() => setJoined({ userId: currentUser.id, ids: [] }))
  }, [currentUser])

  // Only the person who organized a hike may edit it
  function canEdit(hike) {
    return Boolean(currentUser && hike && String(hike.organizerId) === String(currentUser.id))
  }

  // Put the hike the server sent back in place of the old copy
  function replaceHike(updated) {
    setHikes((current) => current.map((hike) => (hike.id === updated.id ? updated : hike)))
  }

  // joinHike / leaveHike return '' on success, or the error message to show
  async function joinHike(id) {
    try {
      replaceHike(await api(`/api/group-hikes/${id}/join`, { method: 'POST' }))
      setJoined({ userId: currentUser.id, ids: [...joinedIds, id] })
      return ''
    } catch (err) {
      return err.message
    }
  }

  async function leaveHike(id) {
    try {
      replaceHike(await api(`/api/group-hikes/${id}/join`, { method: 'DELETE' }))
      setJoined({ userId: currentUser.id, ids: joinedIds.filter((joinedId) => joinedId !== id) })
      return ''
    } catch (err) {
      return err.message
    }
  }

  // --- Organize / edit / delete (used by the hike form and the hike page).
  // Each one returns { error: '' } on success, or { error: 'message' } to show.
  // The server checks that only the organizer can edit or delete a hike.

  // Organize a hike: the server saves it and sends back the new hike (with its id)
  async function addHike(newHike) {
    try {
      const created = await api('/api/group-hikes', { method: 'POST', body: newHike })
      setHikes((current) => [...current, created])
      return { id: created.id, error: '' }
    } catch (err) {
      return { error: err.message }
    }
  }

  async function updateHike(id, changes) {
    try {
      replaceHike(await api(`/api/group-hikes/${id}`, { method: 'PUT', body: changes }))
      return { error: '' }
    } catch (err) {
      return { error: err.message }
    }
  }

  async function deleteHike(id) {
    try {
      await api(`/api/group-hikes/${id}`, { method: 'DELETE' })
      setHikes((current) => current.filter((hike) => hike.id !== id))
      setJoined((current) => ({ ...current, ids: current.ids.filter((joinedId) => joinedId !== id) }))
      return { error: '' }
    } catch (err) {
      return { error: err.message }
    }
  }

  return (
    <HikesContext.Provider
      value={{
        hikes, loading, error, loadHikes, joinedIds, joinHike, leaveHike,
        addHike, updateHike, deleteHike, canEdit,
      }}
    >
      {children}
    </HikesContext.Provider>
  )
}
