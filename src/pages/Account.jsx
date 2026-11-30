import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useHikes } from '../context/HikesContext'
import { FormError, FormField, inputClass } from '../components/FormField'

// Account page (/account, logged in only): change your name, email or
// password, or delete your account. Uses PUT and DELETE /api/users/me.
export default function Account() {
  return (
    <div className="mx-auto max-w-md space-y-8 pt-10 pb-6">
      <h1 className="display-lg">Your account</h1>
      <DetailsForm />
      <PasswordForm />
      <DeleteAccount />
    </div>
  )
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Green confirmation shown after a successful save
function Saved({ message }) {
  if (!message) return null
  return (
    <p role="status" className="mb-5 border-l-2 border-olive bg-olive/10 px-4 py-3 text-sm font-semibold dark:border-limestone">
      {message}
    </p>
  )
}

// Name and email. Only the fields that changed are sent to the API.
function DetailsForm() {
  const { currentUser, updateAccount } = useAuth()
  const [name, setName] = useState(currentUser.name)
  const [email, setEmail] = useState(currentUser.email)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const clearMessages = () => {
    setError('')
    setSaved('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    clearMessages()

    if (!name.trim() || !email.trim()) {
      setError('Please fill in your name and email.')
      return
    }
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }

    const changes = {}
    if (name.trim() !== currentUser.name) changes.name = name.trim()
    if (email.trim().toLowerCase() !== currentUser.email) changes.email = email.trim()
    if (Object.keys(changes).length === 0) {
      setSaved('Nothing to save: your details are unchanged.')
      return
    }

    setSubmitting(true)
    const message = await updateAccount(changes)
    setSubmitting(false)
    if (message) {
      setError(message === 'Email already registered' ? 'Another account already uses this email.' : message)
      return
    }
    setSaved('Your details are saved.')
  }

  return (
    <section aria-labelledby="details-heading" className="surface p-8">
      <h2 id="details-heading" className="display-md mb-5 text-xl">
        Your details
      </h2>
      <Saved message={saved} />
      <FormError message={error} />
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField id="account-name" label="Full name">
          <input
            id="account-name"
            type="text"
            autoComplete="name"
            maxLength={100}
            value={name}
            onChange={(e) => {
              clearMessages()
              setName(e.target.value)
            }}
            className={inputClass}
          />
        </FormField>
        <FormField id="account-email" label="Email address" hint="You log in with this email">
          <input
            id="account-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              clearMessages()
              setEmail(e.target.value)
            }}
            className={inputClass}
          />
        </FormField>
        <button type="submit" disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
          {submitting ? 'Saving…' : 'Save details'}
        </button>
      </form>
    </section>
  )
}

// New password, typed twice. The API stores only its bcrypt hash.
function PasswordForm() {
  const { updateAccount } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaved('')

    if (!password || !confirm) {
      setError('Please type your new password twice.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    const message = await updateAccount({ password })
    setSubmitting(false)
    if (message) {
      setError(message)
      return
    }
    setPassword('')
    setConfirm('')
    setSaved('Your password is changed. Use the new one next time you log in.')
  }

  return (
    <section aria-labelledby="password-heading" className="surface p-8">
      <h2 id="password-heading" className="display-md mb-5 text-xl">
        Change password
      </h2>
      <Saved message={saved} />
      <FormError message={error} />
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField id="account-password" label="New password" hint="At least 6 characters">
          <input
            id="account-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setError('')
              setPassword(e.target.value)
            }}
            className={inputClass}
          />
        </FormField>
        <FormField id="account-confirm" label="Confirm new password">
          <input
            id="account-confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setError('')
              setConfirm(e.target.value)
            }}
            className={inputClass}
          />
        </FormField>
        <button type="submit" disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
          {submitting ? 'Saving…' : 'Change password'}
        </button>
      </form>
    </section>
  )
}

// Deletes the account after a confirmation, then logs out and goes home.
function DeleteAccount() {
  const { deleteAccount } = useAuth()
  const { loadHikes } = useHikes()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    const sure = window.confirm(
      'Delete your account? The hikes you organized will be deleted, and you will leave the hikes you joined. This cannot be undone.',
    )
    if (!sure) return

    setDeleting(true)
    setError('')
    const message = await deleteAccount()
    if (message) {
      setError(message)
      setDeleting(false)
      return
    }
    // Your hikes are gone and your spots are free again: reload the hike list
    loadHikes()
    navigate('/', { replace: true })
  }

  return (
    <section aria-labelledby="delete-heading" className="surface p-8">
      <h2 id="delete-heading" className="display-md mb-2 text-xl">
        Delete account
      </h2>
      <p className="mb-5 text-sm opacity-80">
        This deletes the hikes you organized and removes you from the hikes you joined. It can’t be undone.
      </p>
      <FormError message={error} />
      <button type="button" onClick={handleDelete} disabled={deleting} className="btn btn-outline w-full disabled:opacity-60">
        {deleting ? 'Deleting…' : 'Delete my account'}
      </button>
    </section>
  )
}
