import { useState } from 'react'
import { Brand } from '../components/SiteLayout.jsx'

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')

function AuthActionLayout({ title, description, children }) {
  return (
    <div className="auth-page">
      <section className="auth-story" aria-label="Sigma Lab">
        <Brand light />
        <div className="auth-story__copy">
          <span className="auth-story__eyebrow">AKUN SIGMA LAB</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </section>
      <section className="auth-panel" aria-label={title}>
        <div className="auth-card">
          <h2>{title}</h2>
          {children}
        </div>
      </section>
    </div>
  )
}

function EmailActionPage({ mode }) {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const isForgotPassword = mode === 'forgot-password'
  const title = isForgotPassword ? 'Lupa password?' : 'Kirim ulang verifikasi'

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)

    try {
      const response = await fetch(
        `${apiUrl}/api/auth/${isForgotPassword ? 'forgot-password' : 'resend-verification'}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email }),
        }
      )
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Permintaan gagal')
      setMessage(data.message)
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat terhubung ke server')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthActionLayout
      title={title}
      description={isForgotPassword
        ? 'Masukkan email akunmu. Jika terdaftar, kami akan mengirim tautan untuk mengatur password baru.'
        : 'Masukkan email akun yang belum diverifikasi untuk mengirim ulang tautan verifikasi.'}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-field">
          Email
          <input
            type="email"
            autoComplete="email"
            maxLength="150"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Mengirim...' : 'Kirim email'}
        </button>
      </form>
      <p className="auth-card__switch"><a href="/login">Kembali ke login</a></p>
    </AuthActionLayout>
  )
}

export function ForgotPassword() {
  return <EmailActionPage mode="forgot-password" />
}

export function ResendVerification() {
  return <EmailActionPage mode="resend-verification" />
}

export function VerifyEmail() {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const token = new URLSearchParams(window.location.search).get('token') || ''

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const response = await fetch(`${apiUrl}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Verifikasi email gagal')
      setMessage(data.message)
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat terhubung ke server')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthActionLayout
      title="Verifikasi email"
      description="Konfirmasi alamat email untuk mengaktifkan akun Sigma Lab."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        {!token && <p className="auth-error" role="alert">Token verifikasi tidak ditemukan.</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        {!message && (
          <button className="auth-submit" type="submit" disabled={!token || submitting}>
            {submitting ? 'Memverifikasi...' : 'Verifikasi email'}
          </button>
        )}
      </form>
      <p className="auth-card__switch"><a href="/login">Kembali ke login</a></p>
    </AuthActionLayout>
  )
}

export function ResetPassword() {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const token = new URLSearchParams(window.location.search).get('token') || ''

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    const confirmPassword = String(form.get('confirmPassword') || '')
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak sama')
      return
    }

    setSubmitting(true)
    try {
      const response = await fetch(`${apiUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, password }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Reset password gagal')
      setMessage(data.message)
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat terhubung ke server')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthActionLayout
      title="Buat password baru"
      description="Tautan reset berlaku selama 30 menit. Password minimal 8 karakter dan maksimal 72 byte."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        {token ? (
          <>
            <label className="auth-field">
              Password baru
              <input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="72" required />
            </label>
            <label className="auth-field">
              Konfirmasi password
              <input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" maxLength="72" required />
            </label>
          </>
        ) : <p className="auth-error" role="alert">Token reset tidak ditemukan.</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        {!message && (
          <button className="auth-submit" type="submit" disabled={!token || submitting}>
            {submitting ? 'Menyimpan...' : 'Ubah password'}
          </button>
        )}
      </form>
      <p className="auth-card__switch"><a href="/login">Kembali ke login</a></p>
    </AuthActionLayout>
  )
}
