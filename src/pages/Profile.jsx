import { useEffect, useState } from 'react'

const roleLabels = {
  mahasiswa: 'Mahasiswa',
  dosen: 'Dosen',
  dosen_pembimbing_klub: 'Dosen Pembimbing Klub',
}

export default function Profile() {
  const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    fetch(`${apiUrl}/api/auth/me`, { credentials: 'include' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.message || 'Sesi tidak valid')
        if (active) setUser(data.user)
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message)
          window.location.assign('/login?redirect=/profile')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [apiUrl])

  async function handleProfileSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    const form = new FormData(event.currentTarget)
    const body = {
      name: String(form.get('name') || '').trim(),
      accountRole: String(form.get('accountRole') || 'mahasiswa'),
      phone: String(form.get('phone') || '').trim(),
      studentId: String(form.get('studentId') || '').trim(),
      department: String(form.get('department') || '').trim(),
      bio: String(form.get('bio') || '').trim(),
      avatarUrl: String(form.get('avatarUrl') || '').trim(),
    }

    try {
      const response = await fetch(`${apiUrl}/api/auth/profile`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Profil gagal diperbarui')
      setUser(data.user)
      setNotice('Profil berhasil diperbarui.')
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat terhubung ke server')
    } finally {
      setSaving(false)
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault()
    setChangingPassword(true)
    setError('')
    setNotice('')
    const form = new FormData(event.currentTarget)

    try {
      const response = await fetch(`${apiUrl}/api/auth/change-password`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: String(form.get('currentPassword') || ''),
          newPassword: String(form.get('newPassword') || ''),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Password gagal diubah')
      event.currentTarget.reset()
      setNotice(data.message)
      window.setTimeout(() => window.location.assign('/login'), 800)
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat terhubung ke server')
    } finally {
      setChangingPassword(false)
    }
  }

  async function handleLogout() {
    await fetch(`${apiUrl}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    }).catch(() => {})
    window.location.assign('/login')
  }

  if (loading) return <section className="profile-page"><p>Memuat profil...</p></section>
  if (!user) return null

  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <section className="profile-page">
      <div className="profile-shell">
        <aside className="profile-sidebar">
          <div className="profile-avatar">
            {user.avatarUrl
              ? <img src={user.avatarUrl} alt={`Foto profil ${user.name}`} />
              : <span>{initials}</span>}
          </div>
          <h1>{user.name}</h1>
          <p>{roleLabels[user.accountRole] || 'Mahasiswa'}</p>
          <span className="profile-email">{user.email}</span>
          <button type="button" className="profile-logout" onClick={handleLogout}>Keluar</button>
        </aside>

        <div className="profile-content">
          <div className="profile-heading">
            <span className="eyebrow">AKUN SAYA</span>
            <h2>Pengaturan profil</h2>
          </div>

          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="form-success" role="status">{notice}</p>}

          <form className="profile-form" onSubmit={handleProfileSubmit}>
            <h3>Informasi umum</h3>
            <div className="profile-form__grid">
              <label className="auth-field">
                Nama lengkap
                <input name="name" defaultValue={user.name} required maxLength="100" />
              </label>
              <label className="auth-field">
                Peran
                <select name="accountRole" defaultValue={user.accountRole} className="auth-select">
                  <option value="mahasiswa">Mahasiswa</option>
                  <option value="dosen">Dosen</option>
                  <option value="dosen_pembimbing_klub">Dosen Pembimbing Klub</option>
                </select>
              </label>
              <label className="auth-field">
                Email
                <input value={user.email} readOnly />
              </label>
              <label className="auth-field">
                No. HP
                <input name="phone" defaultValue={user.phone} maxLength="32" inputMode="tel" />
              </label>
              <label className="auth-field">
                NIM / ID Pengguna
                <input name="studentId" defaultValue={user.studentId} maxLength="50" />
              </label>
              <label className="auth-field">
                Program studi / Departemen
                <input name="department" defaultValue={user.department} maxLength="150" />
              </label>
              <label className="auth-field profile-form__wide">
                URL foto profil
                <input name="avatarUrl" defaultValue={user.avatarUrl} maxLength="255" type="url" placeholder="https://..." />
              </label>
              <label className="auth-field profile-form__wide">
                Bio
                <textarea name="bio" defaultValue={user.bio} maxLength="500" rows="4" placeholder="Ceritakan singkat tentang dirimu" />
              </label>
            </div>
            <button className="button button--primary" type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan profil'}
            </button>
          </form>

          <form className="profile-form profile-security" onSubmit={handlePasswordSubmit}>
            <h3>Keamanan</h3>
            <div className="profile-form__grid">
              <label className="auth-field">
                Password saat ini
                <input name="currentPassword" type="password" autoComplete="current-password" required />
              </label>
              <label className="auth-field">
                Password baru
                <input name="newPassword" type="password" autoComplete="new-password" minLength="8" required />
              </label>
            </div>
            <button className="button button--secondary" type="submit" disabled={changingPassword}>
              {changingPassword ? 'Mengubah...' : 'Ubah password'}
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
