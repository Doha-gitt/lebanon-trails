import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { FormError, FormField, inputClass } from '../components/FormField'

export default function Register() {
  const { register } = useAuth()
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  // True while the API creates the account
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()
  // Page to return to after logging in, passed along from the Login page
  const from = useLocation().state?.from

  const handleChange = (e) => {
    // Clear error dynamically as the user types
    if (error) setError('')
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleRegister = async (e) => {
    e.preventDefault()

    // Always clear existing errors at the start of submission
    setError('')

    const { name, email, password, confirmPassword } = formData

    // 1. Check for empty fields
    if (!name.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      setError('Please fill in all fields.')
      return
    }

    // 2. Email format validation check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address.')
      return
    }

    // 3. Password match check
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    // 4. Password length check
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    // 5. Create the account in the database. The API logs the new user in
    //    straight away, or sends an error (e.g. the email is already used).
    setSubmitting(true)
    const registerError = await register({ name: name.trim(), email: email.trim(), password })
    setSubmitting(false)
    if (registerError) {
      setError(
        registerError === 'Email already registered'
          ? 'An account with this email already exists. Log in instead.'
          : registerError,
      )
      return
    }

    // Logged in: go back to the page that asked for an account, or the trails
    navigate(from ?? '/trails', { replace: Boolean(from) })
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="surface w-full max-w-md p-8">
        <div className="mb-6 text-center">
          <h1 className="display-md">Create your account</h1>
          <p className="mt-1 text-sm opacity-80">Create an account to organize and join group hikes</p>
        </div>

        <FormError message={error} />

        <form onSubmit={handleRegister} noValidate className="space-y-4">
          <FormField id="register-name" label="Full name">
            <input
              id="register-name"
              type="text"
              name="name"
              autoComplete="name"
              value={formData.name}
              onChange={handleChange}
              className={inputClass}
            />
          </FormField>
          <FormField id="register-email" label="Email address">
            <input
              id="register-email"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              className={inputClass}
              placeholder="user@example.com"
            />
          </FormField>
          <FormField id="register-password" label="Password" hint="At least 6 characters">
            <input
              id="register-password"
              type="password"
              name="password"
              autoComplete="new-password"
              value={formData.password}
              onChange={handleChange}
              className={inputClass}
            />
          </FormField>
          <FormField id="register-confirm" label="Confirm password">
            <input
              id="register-confirm"
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              value={formData.confirmPassword}
              onChange={handleChange}
              className={inputClass}
            />
          </FormField>

          <button type="submit" disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold underline underline-offset-4">
            Log in here
          </Link>
        </p>
      </div>
    </div>
  )
}
