import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { apiClient } from '../api/client'
import type { ApiError } from '../api/client'
import type { AuthUser, RegistrationRole, TokenResponse } from '../api/types'

type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  sessionExpired: boolean
  login: (email: string, password: string) => Promise<void>
  register: (fullName: string, email: string, password: string, role: RegistrationRole) => Promise<void>
  logout: () => void
  dismissSessionExpired: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function resolveRole(user: AuthUser): Promise<AuthUser> {
  if (user.role) return user
  try {
    await apiClient.get('/profiles/students/me')
    return { ...user, role: 'STUDENT' }
  } catch (caught) {
    if (typeof caught !== 'object' || caught === null || !('status' in caught)) {
      throw caught
    }
    if (caught.status === 404) return { ...user, role: 'STUDENT' }
    if (caught.status !== 403) throw caught
  }
  try {
    await apiClient.get('/profiles/companies')
    return { ...user, role: 'EMPLOYER' }
  } catch (caught) {
    if (typeof caught === 'object' && caught !== null && 'status' in caught && caught.status === 403) {
      return { ...user, role: 'PLACEMENT_OFFICER' }
    }
    throw caught
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionExpired, setSessionExpired] = useState(false)

  const logout = useCallback(() => {
    localStorage.removeItem('access_token')
    setUser(null)
  }, [])

  useEffect(() => {
    apiClient.setUnauthorizedHandler(() => {
      setSessionExpired(true)
      logout()
    })
    return () => apiClient.setUnauthorizedHandler(null)
  }, [logout])

  useEffect(() => {
    let active = true
    const token = localStorage.getItem('access_token')
    if (!token) {
      setLoading(false)
      return
    }
    apiClient.get<AuthUser>('/auth/me')
      .then(resolveRole)
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch((error: ApiError) => {
        if (active && error.status === 401) {
          localStorage.removeItem('access_token')
          setUser(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const persistLogin = useCallback(async (email: string, password: string) => {
    const token = await apiClient.post<TokenResponse>('/auth/login', { email, password })
    localStorage.setItem('access_token', token.access_token)
    const currentUser = await resolveRole(await apiClient.get<AuthUser>('/auth/me'))
    setSessionExpired(false)
    setUser(currentUser)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    await persistLogin(email, password)
  }, [persistLogin])

  const register = useCallback(async (
    fullName: string,
    email: string,
    password: string,
    role: RegistrationRole,
  ) => {
    await apiClient.post<AuthUser>('/auth/register', {
      full_name: fullName,
      email,
      password,
      role,
    })
    await persistLogin(email, password)
  }, [persistLogin])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    sessionExpired,
    login,
    register,
    logout,
    dismissSessionExpired: () => setSessionExpired(false),
  }), [user, loading, sessionExpired, login, register, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
