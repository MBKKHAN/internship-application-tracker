import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { apiClient } from '../api/client'
import type { ApiError } from '../api/client'
import type {
  Application,
  ApplicationCreate,
  ApplicationStatus,
  ApplicationUpdate,
  CompanyCreate,
  CompanyProfile,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'

type WorkspaceContextValue = {
  applications: Application[]
  companies: CompanyProfile[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  createApplication: (payload: ApplicationCreate) => Promise<Application>
  updateApplication: (id: number, payload: ApplicationUpdate) => Promise<Application>
  transitionStatus: (
    id: number,
    status: ApplicationStatus,
    details?: { feedback?: string | null; rejection_reason?: string | null },
  ) => Promise<Application>
  deleteApplication: (id: number) => Promise<void>
  createCompany: (payload: CompanyCreate) => Promise<CompanyProfile>
  updateCompany: (id: number, payload: CompanyCreate) => Promise<CompanyProfile>
  findCompanies: (search?: string) => Promise<CompanyProfile[]>
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [applications, setApplications] = useState<Application[]>([])
  const [companies, setCompanies] = useState<CompanyProfile[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [applicationItems, companyItems] = await Promise.all([
        apiClient.get<Application[]>('/applications/'),
        apiClient.get<CompanyProfile[]>('/applications/companies'),
      ])
      setApplications(applicationItems)
      setCompanies(companyItems)
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Could not load workspace data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user?.role === 'STUDENT' || user?.role === 'EMPLOYER') void refresh()
    else {
      setApplications([])
      setCompanies([])
      setError(null)
      setLoading(false)
    }
  }, [user, refresh])

  const createApplication = useCallback(async (payload: ApplicationCreate) => {
    const created = await apiClient.post<Application>('/applications/', payload)
    setApplications((current) => [created, ...current])
    return created
  }, [])

  const updateApplication = useCallback(async (id: number, payload: ApplicationUpdate) => {
    const updated = await apiClient.patch<Application>(`/applications/${id}`, payload)
    setApplications((current) => current.map((item) => item.id === id ? updated : item))
    return updated
  }, [])

  const transitionStatus = useCallback(async (
    id: number,
    status: ApplicationStatus,
    details?: { feedback?: string | null; rejection_reason?: string | null },
  ) => {
    const previous = applications.find((item) => item.id === id)
    if (!previous) throw new Error('Application not found')
    setApplications((current) => current.map((item) => (
      item.id === id ? { ...item, status, updated_at: new Date().toISOString() } : item
    )))
    try {
      const updated = await apiClient.patch<Application>(`/applications/${id}/status`, {
        status,
        feedback: details?.feedback?.trim() || null,
        rejection_reason: details?.rejection_reason?.trim() || null,
      })
      setApplications((current) => current.map((item) => item.id === id ? updated : item))
      return updated
    } catch (caught) {
      setApplications((current) => current.map((item) => item.id === id ? previous : item))
      throw caught
    }
  }, [applications])

  const deleteApplication = useCallback(async (id: number) => {
    await apiClient.delete<void>(`/applications/${id}`)
    setApplications((current) => current.filter((item) => item.id !== id))
  }, [])

  const createCompany = useCallback(async (payload: CompanyCreate) => {
    const created = await apiClient.post<CompanyProfile>('/applications/companies', payload)
    setCompanies((current) => {
      if (current.some((item) => item.id === created.id)) return current
      return [...current, created].sort((a, b) => a.name.localeCompare(b.name))
    })
    return created
  }, [])

  const updateCompany = useCallback(async (id: number, payload: CompanyCreate) => {
    const updated = await apiClient.patch<CompanyProfile>(`/applications/companies/${id}`, payload)
    setCompanies((current) => current.map((item) => item.id === id ? updated : item)
      .sort((a, b) => a.name.localeCompare(b.name)))
    return updated
  }, [])

  const findCompanies = useCallback(async (search = '') => {
    const items = await apiClient.get<CompanyProfile[]>(
      `/applications/companies${search ? `?search=${encodeURIComponent(search)}` : ''}`,
    )
    setCompanies(items)
    return items
  }, [])

  const value = useMemo(() => ({
    applications,
    companies,
    loading,
    error,
    refresh,
    createApplication,
    updateApplication,
    transitionStatus,
    deleteApplication,
    createCompany,
    updateCompany,
    findCompanies,
  }), [
    applications,
    companies,
    loading,
    error,
    refresh,
    createApplication,
    updateApplication,
    transitionStatus,
    deleteApplication,
    createCompany,
    updateCompany,
    findCompanies,
  ])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext)
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider')
  return context
}
