import { useEffect, useState } from 'react'
import { Brand } from '../components/SiteLayout.jsx'
import { useAuth } from '../context/useAuth.js'
import { loadGoogleIdentityScript, requestGoogleAccessToken } from '../utils/googleAuth.js'

function AuthIllustration() {
  return (
    <div className="auth-illustration" aria-hidden="true">
      <div className="auth-illustration__window">
        <div className="auth-illustration__bar"><i /><i /><i /></div>
        <div className="auth-illustration__sidebar"><i /><i /><i /><i /></div>
        <div className="auth-illustration__content">
          <div className="auth-illustration__tile" />
          <div className="auth-illustration__lines"><i /><i /><i /></div>
          <div className="auth-illustration__panel" />
        </div>
      </div>
      <div className="auth-illustration__note" />
    </div>
  )
}

function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { apiUrl, isAuthenticated, setSession } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState('')
  const [googleError, setGoogleError] = useState('')

  const params = new URLSearchParams(window.location.search)
  const redirect = params.get('redirect')
  const allowedRedirects = ['/about', '/portfolio', '/projects', '/home', '/profile']
  const postAuthRedirect = allowedRedirects.includes(redirect) ? redirect : '/home'
  const loginHref = isRegister
    ? `/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`
    : postAuthRedirect
  const registerHref = `/register${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`

  const title = isRegister ? 'Daftar' : 'Masuk'
  const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()

  useEffect(() => {
    if (isAuthenticated) {
      window.location.replace(postAuthRedirect)
    }
  }, [isAuthenticated, postAuthRedirect])

  useEffect(() => {
    if (!googleClientId) return
    loadGoogleIdentityScript().catch(() => {
      // Error will be surfaced cleanly if the user clicks the Google button
    })
  }, [googleClientId])

  async function handleGoogleAuth() {
    setError('')
    setGoogleError('')

    if (!googleClientId) {
      setGoogleError('Login Google belum dikonfigurasi. Tambahkan VITE_GOOGLE_CLIENT_ID di file .env.')
      return
    }

    setGoogleLoading(true)
    try {
      if (!window.google?.accounts?.oauth2) {
        await loadGoogleIdentityScript()
      }

      const accessToken = await requestGoogleAccessToken(googleClientId)

      const response = await fetch(`${apiUrl}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.message || 'Login dengan Google gagal. Silakan coba lagi.')
      }

      setSession(data.token, data.user)
      window.location.assign(postAuthRedirect)
    } catch (requestError) {
      const message = requestError?.message === 'Failed to fetch'
        ? 'Tidak dapat terhubung ke server. Pastikan backend Sigma Lab sedang berjalan.'
        : (requestError?.message || 'Gagal masuk dengan Google. Silakan coba lagi.')
      setGoogleError(message)
      setGoogleLoading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setGoogleError('')

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    const password = String(form.get('password') || '')

    if (isRegister) {
      if (password !== String(form.get('confirmPassword') || '')) {
        setError('Konfirmasi password tidak sama')
        return
      }
      if (!form.get('terms')) {
        setError('Setujui syarat dan ketentuan untuk melanjutkan')
        return
      }
    }

    setSubmitting(true)
    try {
      const body = isRegister
        ? { name: String(form.get('name') || '').trim(), email, password }
        : { email, password }
      const response = await fetch(`${apiUrl}/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.message || 'Permintaan gagal')
      }

      setSession(data.token, data.user)
      window.location.assign(postAuthRedirect)
    } catch (requestError) {
      const message = requestError?.message === 'Failed to fetch'
        ? 'Tidak dapat terhubung ke server. Pastikan backend Sigma Lab sedang berjalan.'
        : (requestError?.message || 'Tidak dapat terhubung ke server')
      setError(message)
      setSubmitting(false)
    }
  }

  const isBusy = submitting || googleLoading

  return (
    <div className={`auth-page${isRegister ? ' auth-page--register' : ''}`}>
      <section className="auth-story" aria-label="Tentang Sigma Lab">
        <Brand light />
        <div className="auth-story__copy">
          <span className="auth-story__eyebrow">
            {isRegister ? 'BERGABUNG DENGAN SIGMA LAB' : 'SELAMAT DATANG KEMBALI'}
          </span>
          <h1>
            {isRegister
              ? 'Buat akun dan mulai berkarya bersama'
              : 'Masuk untuk melanjutkan project kamu'}
          </h1>
          <p>
            {isRegister
              ? 'Daftar gratis untuk mengikuti project, mengirim request, dan menampilkan karyamu di portofolio.'
              : 'Lihat project yang kamu ikuti, pantau request, dan kelola profilmu di Sigma Lab.'}
          </p>
        </div>
        <AuthIllustration />
      </section>

      <section className="auth-panel" aria-label={title}>
        <div className="auth-card">
          <h2>{title}</h2>
          <p className="auth-card__intro">
            {isRegister
              ? 'Lengkapi data berikut untuk membuat akun.'
              : 'Masukkan email dan password akunmu.'}
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <label className="auth-field">
                  Nama Lengkap
                  <input name="name" autoComplete="name" placeholder="Nama lengkap" disabled={isBusy} />
                </label>
                <div className="auth-form__row">
                  <label className="auth-field">
                    NIM
                    <input
                      name="studentId"
                      autoComplete="off"
                      inputMode="numeric"
                      placeholder="Nomor induk"
                      disabled={isBusy}
                    />
                  </label>
                  <label className="auth-field">
                    No HP
                    <input
                      name="phone"
                      type="text"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="08xx xxxx xxxx"
                      disabled={isBusy}
                    />
                  </label>
                </div>
              </>
            )}

            <label className="auth-field">
              Email
              <input
                name="email"
                type="text"
                inputMode="email"
                autoComplete="email"
                placeholder="nama@email.com"
                disabled={isBusy}
              />
            </label>

            <label className="auth-field">
              Password
              <span className="auth-password">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'Min. 8 karakter' : 'Masukkan password'}
                  disabled={isBusy}
                />
                <button
                  className="auth-password__toggle"
                  type="button"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                </button>
              </span>
            </label>

            {isRegister && (
              <>
                <label className="auth-field">
                  Konfirmasi Password
                  <input
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Ulangi password"
                    disabled={isBusy}
                  />
                </label>
                <label className="auth-check">
                  <input name="terms" type="checkbox" disabled={isBusy} />
                  <span>Saya setuju dengan syarat dan ketentuan Sigma Lab</span>
                </label>
              </>
            )}

            {!isRegister && (
              <div className="auth-form__options">
                <label className="auth-check">
                  <input name="remember" type="checkbox" disabled={isBusy} />
                  <span>Ingat saya</span>
                </label>
                <button className="auth-inline-button" type="button">
                  Lupa password?
                </button>
              </div>
            )}

            {error && <p className="auth-error" role="alert">{error}</p>}

            <button className="auth-submit" type="submit" disabled={isBusy}>
              {submitting ? 'Memproses...' : isRegister ? 'Buat Akun' : 'Masuk'}
            </button>
          </form>

          <div className="auth-divider"><span>atau</span></div>
          <button
            className="auth-google"
            type="button"
            onClick={handleGoogleAuth}
            disabled={isBusy}
            aria-busy={googleLoading}
          >
            {googleLoading ? (
              <span className="auth-google__spinner" aria-hidden="true" />
            ) : (
              <span className="auth-google__mark" aria-hidden="true">G</span>
            )}
            {googleLoading
              ? 'Menghubungkan ke Google...'
              : isRegister
                ? 'Daftar dengan Google'
                : 'Masuk dengan Google'}
          </button>

          {googleError && (
            <p className="auth-error auth-error--google" role="alert">
              {googleError}
            </p>
          )}

          <p className="auth-card__switch">
            {isRegister ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            <a href={isRegister ? loginHref : registerHref}>
              {isRegister ? 'Login' : 'Daftar sekarang'}
            </a>
          </p>
        </div>
      </section>
    </div>
  )
}

export function Login() {
  return <AuthPage mode="login" />
}

export function Register() {
  return <AuthPage mode="register" />
}
