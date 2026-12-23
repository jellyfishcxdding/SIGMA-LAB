import { useCallback, useEffect, useState } from 'react'
import { AuthContext } from './useAuth.js'

const TOKEN_KEY = 'sigma_token'
const USER_KEY = 'sigma_user'
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    localStorage.removeItem(USER_KEY)
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '')
  const [user, setUser] = useState(() => readStoredUser())
  const [verifying, setVerifying] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken('')
    setUser(null)
    setVerifying(false)
  }, [])

  const setSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken)
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    setToken(nextToken)
    setUser(nextUser)
    setVerifying(false)
  }, [])

  const logout = useCallback((redirectTo = '/login') => {
    clearSession()
    if (redirectTo) {
      window.location.assign(redirectTo)
    }
  }, [clearSession])

  const refreshUser = useCallback(async (activeToken) => {
    const authToken = activeToken ?? localStorage.getItem(TOKEN_KEY)
    if (!authToken) {
      setVerifying(false)
      return null
    }

    try {
      const response = await fetch(`${API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })

      if (response.status === 401 || response.status === 404) {
        clearSession()
        return null
      }

      if (response.ok) {
        const data = await response.json().catch(() => ({}))
        if (data.user) {
          localStorage.setItem(USER_KEY, JSON.stringify(data.user))
          setUser(data.user)
          return data.user
        }
      }
    } catch {
      // Keep cached user if backend is temporarily unreachable
    } finally {
      setVerifying(false)
    }

    return null
  }, [clearSession])

  useEffect(() => {
    if (!token) return
    let active = true

    fetch(`${API_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!active) return
        if (response.status === 401 || response.status === 404) {
          clearSession()
          return
        }
        if (response.ok) {
          const data = await response.json().catch(() => ({}))
          if (active && data.user) {
            localStorage.setItem(USER_KEY, JSON.stringify(data.user))
            setUser(data.user)
          }
        }
      })
      .catch(() => {
        // Keep cached user if backend is temporarily unreachable
      })
      .finally(() => {
        if (active) setVerifying(false)
      })

    return () => {
      active = false
    }
  }, [token, clearSession])

  useEffect(() => {
    function handleStorage(event) {
      if (event.key === TOKEN_KEY || event.key === USER_KEY) {
        setToken(localStorage.getItem(TOKEN_KEY) || '')
        setUser(readStoredUser())
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const value = {
    apiUrl: API_URL,
    token,
    user,
    loading: Boolean(token) && verifying,
    isAuthenticated: Boolean(token && user),
    setSession,
    clearSession,
    logout,
    refreshUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
