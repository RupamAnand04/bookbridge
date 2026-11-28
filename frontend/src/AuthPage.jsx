import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'

const API_URL =
  import.meta.env.VITE_API_URL || 'https://bookbridge-backend-4w8m.onrender.com/api'

function AuthPage({ mode = 'login', onAuthSuccess }) {
  const navigate = useNavigate()
  const isSignup = mode === 'signup'

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')

    const cleanName = name.trim()
    const cleanEmail = email.trim().toLowerCase()

    if (isSignup && !cleanName) {
      setMessage('Please enter your full name.')
      return
    }

    if (!cleanEmail || !password) {
      setMessage('Please enter your email and password.')
      return
    }

    if (isSignup && password.length < 6) {
      setMessage('Password must contain at least 6 characters.')
      return
    }

    try {
      setLoading(true)

      const endpoint = isSignup ? 'signup' : 'login'
      const payload = isSignup
        ? { name: cleanName, email: cleanEmail, password }
        : { email: cleanEmail, password }

      const response = await axios.post(
        `${API_URL}/auth/${endpoint}`,
        payload,
        { timeout: 45000 }
      )

      const { token, user } = response.data || {}

      if (!token || !user) {
        throw new Error('Invalid response received from the server.')
      }

      const normalizedUser = {
        ...user,
        _id: user._id || user.id,
        id: user.id || user._id,
      }

      localStorage.setItem('bookbridge_token', token)
      localStorage.setItem('bookbridge-token', token)
      localStorage.setItem('bookbridge_user', JSON.stringify(normalizedUser))

      if (typeof onAuthSuccess === 'function') {
        onAuthSuccess(normalizedUser, token)
      }

      navigate('/dashboard', { replace: true })
    } catch (error) {
      console.error('Authentication error:', error)
      setMessage(
        error.response?.data?.message ||
          error.message ||
          'Something went wrong. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-section">
      <section className="auth-container auth-card">
        <Link to="/" className="auth-logo">
          <span>📚</span>
          BookBridge
        </Link>

        <div className="auth-heading">
          <p className="auth-eyebrow">BOOKBRIDGE COMMUNITY</p>
          <h1>{isSignup ? 'Create Your Account' : 'Welcome Back!'}</h1>
          <p className="auth-description">
            {isSignup
              ? 'Join BookBridge and discover a community of readers.'
              : 'Login to continue your BookBridge journey.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignup && (
            <div className="auth-field">
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                type="text"
                placeholder="Enter your full name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="auth-email">Email Address</label>
            <input
              id="auth-email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={6}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
            />
            {isSignup && (
              <small className="auth-help-text">
                Password must contain at least 6 characters.
              </small>
            )}
          </div>

          {message && (
            <p className="auth-error" role="alert">
              {message}
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading
              ? 'Please wait...'
              : isSignup
                ? 'Create Account'
                : 'Login'}
          </button>
        </form>

        <p className="auth-switch-text">
          {isSignup ? 'Already have an account? ' : "Don't have an account? "}
          <Link to={isSignup ? '/login' : '/signup'}>
            {isSignup ? 'Login' : 'Sign Up'}
          </Link>
        </p>

        <Link to="/" className="auth-back-link">
          ← Back to Home
        </Link>
      </section>
    </main>
  )
}

export default AuthPage