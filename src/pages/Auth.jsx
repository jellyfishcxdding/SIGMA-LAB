import { useEffect, useRef, useState } from 'react'
import { Brand } from '../components/SiteLayout.jsx'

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
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [resending, setResending] = useState(false)
  const [googleError, setGoogleError] = useState('')
  const googleButtonRef = useRef(null)
  const redirect = new URLSearchParams(window.location.search).get('redirect')
  const allowedRedirects = ['/about', '/portfolio', '/projects', '/home', '/profile']
  const postAuthRedirect = allowedRedirects.includes(redirect) ? redirect : '/home'
  const loginHref = isRegister ? `/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}` : postAuthRedirect
  const registerHref = `/register${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`

  const title = isRegister ? 'Daftar' : 'Masuk'
  const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

  useEffect(() => {
    if (isRegister) return undefined

    if (!googleClientId) return undefined

    const renderGoogleButton = () => {
      if (!googleButtonRef.current || !window.google?.accounts?.id) {
        setGoogleError('Google Sign-In gagal dimuat. Coba muat ulang halaman.')
        return
      }

      googleButtonRef.current.replaceChildren()
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          if (!credential) {
            setGoogleError('Token Google tidak ditemukan.')
            return
          }

          setGoogleError('')
          setSubmitting(true)
          try {
            const response = await fetch(`${apiUrl}/api/auth/google`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ credential }),
            })
            const data = await response.json().catch(() => ({}))

            if (!response.ok) {
              throw new Error(data.message || 'Login Google gagal')
            }

            window.location.assign(postAuthRedirect)
          } catch (requestError) {
            setGoogleError(requestError.message || 'Tidak dapat terhubung ke server')
          } finally {
            setSubmitting(false)
          }
        },
      })
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(400, googleButtonRef.current.clientWidth),
      })
    }

    const scriptUrl = 'https://accounts.google.com/gsi/client'
    let script = document.querySelector(`script[src="${scriptUrl}"]`)
    const handleLoad = () => renderGoogleButton()
    const handleError = () => setGoogleError('Google Sign-In gagal dimuat. Coba muat ulang halaman.')

    if (window.google?.accounts?.id) {
      renderGoogleButton()
    } else {
      if (!script) {
        script = document.createElement('script')
        script.src = scriptUrl
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', handleLoad)
      script.addEventListener('error', handleError)
    }

    return () => {
      script?.removeEventListener('load', handleLoad)
      script?.removeEventListener('error', handleError)
    }
  }, [apiUrl, googleClientId, isRegister, postAuthRedirect])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')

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
          ? {
              name: String(form.get('name') || '').trim(),
              email,
              password,
              accountRole: String(form.get('accountRole') || 'mahasiswa'),
              studentId: String(form.get('studentId') || '').trim(),
              phone: String(form.get('phone') || '').trim(),
            }
        : { email, password, remember: form.get('remember') === 'on' }
      const response = await fetch(`${apiUrl}/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        if (isRegister && response.status === 503) {
          setRegisteredEmail(email)
          setError(data.message || 'Email verifikasi belum terkirim. Coba kirim ulang.')
          return
        }
        throw new Error(data.message || 'Permintaan gagal')
      }

      if (isRegister) {
        setRegisteredEmail(email)
        setNotice(data.message)
        return
      }

      window.location.assign(postAuthRedirect)
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat terhubung ke server')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendVerification() {
    setResending(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`${apiUrl}/api/auth/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: registeredEmail }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Gagal mengirim ulang email')
      setNotice(data.message)
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat terhubung ke server')
    } finally {
      setResending(false)
    }
  }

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

          {registeredEmail ? (
            <div className="auth-form">
              {notice && <p className="form-success" role="status">{notice}</p>}
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button
                className="auth-submit"
                type="button"
                disabled={resending}
                onClick={handleResendVerification}
              >
                {resending ? 'Mengirim...' : 'Kirim ulang verifikasi'}
              </button>
              <a className="auth-inline-button" href="/login">Kembali ke login</a>
            </div>
          ) : <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <label className="auth-field">
                  Nama Lengkap
                  <input name="name" autoComplete="name" placeholder="Nama lengkap" />
                </label>
                <div className="auth-form__row">
                  <label className="auth-field">
                    NIM
                    <input
                      name="studentId"
                      autoComplete="off"
                      inputMode="numeric"
                      placeholder="Nomor induk"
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
                    />
                  </label>
                </div>
                <label className="auth-field">
                  Saya sebagai
                  <select name="accountRole" defaultValue="mahasiswa" className="auth-select">
                    <option value="mahasiswa">Mahasiswa</option>
                    <option value="dosen">Dosen</option>
                    <option value="dosen_pembimbing_klub">Dosen Pembimbing Klub</option>
                  </select>
                </label>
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
                  />
                </label>
                <label className="auth-check">
                  <input name="terms" type="checkbox" />
                  <span>Saya setuju dengan syarat dan ketentuan Sigma Lab</span>
                </label>
              </>
            )}

            {!isRegister && (
              <div className="auth-form__options">
                <label className="auth-check">
                  <input name="remember" type="checkbox" />
                  <span>Ingat saya</span>
                </label>
                <a className="auth-inline-button" href="/forgot-password">
                  Lupa password?
                </a>
              </div>
            )}

            {error && <p className="auth-error" role="alert">{error}</p>}
            {notice && <p className="form-success" role="status">{notice}</p>}

            <button className="auth-submit" type="submit" disabled={submitting}>
              {submitting ? 'Memproses...' : isRegister ? 'Buat Akun' : 'Masuk'}
            </button>
          </form>}

          {!isRegister && (
            <p className="auth-card__switch">
              Email belum diverifikasi? <a href="/resend-verification">Kirim ulang verifikasi</a>
            </p>
          )}

          {!isRegister && (
            <>
              <div className="auth-divider"><span>atau</span></div>
              <div className="auth-google" ref={googleButtonRef} />
              {(googleError || (!googleClientId && 'Login Google belum dikonfigurasi.')) && (
                <p className="auth-error" role="alert">
                  {googleError || 'Login Google belum dikonfigurasi.'}
                </p>
              )}
            </>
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
