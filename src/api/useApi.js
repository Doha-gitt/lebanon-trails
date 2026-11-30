import { useEffect, useState } from 'react'
import { api } from './client'

// Loads data from the backend for a page (Sarah). Used by Home and Trail List.
//
//   const { data, loading, error, reload } = useApi('/api/trails')
//
// data:    what the server sent back (null until the first answer arrives)
// loading: true while a request is running
// error:   the error message to show, or '' when everything is fine
// reload:  call it to try again, e.g. from a "Try again" button
//
// When `path` changes (for example new filters in the address), it loads
// again. The old data stays on screen until the new data arrives, so the page
// doesn't flash empty between two answers.
export function useApi(path) {
  // Changing this number makes the effect below load again ("Try again")
  const [attempt, setAttempt] = useState(0)
  // A name for the request we want right now. When it differs from the name
  // saved with the last answer, that answer is old: we are still loading.
  const requestKey = `${path} #${attempt}`
  // The last answer from the server, and which request it answered
  const [result, setResult] = useState({ key: null, data: null, error: '' })

  useEffect(() => {
    // If the path changes again before this answer arrives, the answer is
    // out of date: `ignore` stops it from replacing the newer one.
    let ignore = false

    api(path)
      .then((data) => {
        if (!ignore) setResult({ key: requestKey, data, error: '' })
      })
      .catch((err) => {
        // Keep the previous data, and remember the error message
        if (!ignore) setResult((previous) => ({ key: requestKey, data: previous.data, error: err.message }))
      })

    // Cleanup: runs when the path changes or the page closes
    return () => {
      ignore = true
    }
  }, [path, requestKey])

  const loading = result.key !== requestKey
  const error = loading ? '' : result.error

  function reload() {
    setAttempt((count) => count + 1)
  }

  return { data: result.data, loading, error, reload }
}
