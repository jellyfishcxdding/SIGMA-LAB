import { useAuth } from '../context/useAuth.js'

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'SL'
}

function Profile() {
  const { user, logout } = useAuth()

  if (!user) return null

  return (
    <section className="profile-section" aria-label="Profil Pengguna">
      <div className="profile-card">
        <div className="profile-card__header">
          {user.avatar_url ? (
            <img
              className="profile-avatar"
              src={user.avatar_url}
              alt={`Foto profil ${user.name}`}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="profile-avatar profile-avatar--fallback" aria-hidden="true">
              {getInitials(user.name)}
            </div>
          )}
          <div className="profile-card__identity">
            <span className="eyebrow eyebrow--teal">AKUN SIGMA LAB</span>
            <h1>{user.name}</h1>
            <p>{user.email}</p>
            <div className="profile-badges">
              <span className="profile-badge">
                {user.role === 'admin' ? 'Admin' : 'Anggota'}
              </span>
              {user.has_google && (
                <span className="profile-badge profile-badge--google">
                  Terhubung dengan Google
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="profile-card__actions">
          <a className="button button--primary" href="/projects">
            Jelajahi Project <span aria-hidden="true">↗</span>
          </a>
          <a className="button button--outline" href="/portfolio">
            Lihat Portofolio
          </a>
          <button
            className="button profile-logout"
            type="button"
            onClick={() => logout('/login')}
          >
            Keluar
          </button>
        </div>
      </div>
    </section>
  )
}

export default Profile
