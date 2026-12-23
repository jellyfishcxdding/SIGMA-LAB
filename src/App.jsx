import { useEffect } from 'react'
import About from './pages/About.jsx'
import { Login, Register } from './pages/Auth.jsx'
import Home from './pages/Home.jsx'
import Landing from './pages/Landing.jsx'
import Portfolio from './pages/Portofolio.jsx'
import Profile from './pages/Profile.jsx'
import Projects from './pages/Project.jsx'
import { Footer, Header } from './components/SiteLayout.jsx'
import { useAuth } from './context/useAuth.js'
import './App.css'

const routes = {
  '/': Landing,
  '/home': Home,
  '/about': About,
  '/portfolio': Portfolio,
  '/projects': Projects,
  '/profile': Profile,
  '/login': Login,
  '/register': Register,
}

const protectedPaths = new Set(['/profile'])

function ProtectedRoute({ pathname, children }) {
  const { isAuthenticated, loading } = useAuth()

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      window.location.replace(`/login?redirect=${encodeURIComponent(pathname)}`)
    }
  }, [isAuthenticated, loading, pathname])

  if (loading || !isAuthenticated) {
    return (
      <section className="auth-guard" aria-live="polite">
        <p>Memeriksa sesi akun...</p>
      </section>
    )
  }

  return children
}

function App() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  const Page = routes[pathname] || Landing
  const isAuthPage = pathname === '/login' || pathname === '/register'
  const isProtected = protectedPaths.has(pathname)

  return (
    <>
      {!isAuthPage && <Header pathname={pathname} />}
      <main className={isAuthPage ? 'main--auth' : pathname === '/' ? 'main--landing' : undefined}>
        {isProtected ? (
          <ProtectedRoute pathname={pathname}>
            <Page />
          </ProtectedRoute>
        ) : (
          <Page />
        )}
      </main>
      {!isAuthPage && <Footer />}
    </>
  )
}

export default App
