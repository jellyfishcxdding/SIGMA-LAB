import { useEffect } from 'react'
import About from './pages/About.jsx'
import { Login, Register } from './pages/Auth.jsx'
import { ForgotPassword, ResetPassword, ResendVerification, VerifyEmail } from './pages/AuthActions.jsx'
import Home from './pages/Home.jsx'
import Landing from './pages/Landing.jsx'
import Portfolio from './pages/Portofolio.jsx'
import Projects from './pages/Project.jsx'
import Profile from './pages/Profile.jsx'
import { Footer, Header } from './components/SiteLayout.jsx'
import './App.css'

const routes = {
  '/': Landing,
  '/home': Home,
  '/about': About,
  '/portfolio': Portfolio,
  '/projects': Projects,
  '/login': Login,
  '/register': Register,
  '/forgot-password': ForgotPassword,
  '/resend-verification': ResendVerification,
  '/verify-email': VerifyEmail,
  '/reset-password': ResetPassword,
  '/profile': Profile,
}

function App() {
  useEffect(() => {
    localStorage.removeItem('sigma_token')
    localStorage.removeItem('sigma_user')
  }, [])

  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  const Page = routes[pathname] || Landing
  const isAuthPage = [
    '/login',
    '/register',
    '/forgot-password',
    '/resend-verification',
    '/verify-email',
    '/reset-password',
  ].includes(pathname)

  return (
    <>
      {!isAuthPage && <Header pathname={pathname} />}
      <main className={isAuthPage ? 'main--auth' : pathname === '/' ? 'main--landing' : undefined}>
        <Page />
      </main>
      {!isAuthPage && <Footer />}
    </>
  )
}

export default App
