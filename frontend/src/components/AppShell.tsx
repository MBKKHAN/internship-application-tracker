import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { Bell, Menu, Search } from 'lucide-react'
import type { NavigationView } from '../App'
import type { UserRole } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { useWorkspace } from '../data/WorkspaceContext'
import { workflowApi } from '../api/workflows'

type NavigationItem = {
  id: NavigationView
  label: string
  icon: ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: 'true' | 'false' }>
}

const TERMINAL_STATUSES = new Set(['offer', 'rejected', 'withdrawn'])

function readSeenApplicationFingerprints(storageKey: string): Set<string> {
  const parsed: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]')
  if (!Array.isArray(parsed)) return new Set()
  return new Set(parsed.filter((fingerprint): fingerprint is string => typeof fingerprint === 'string'))
}

export function AppShell({
  navigation,
  activeView,
  onNavigate,
  title,
  profileIcon,
  actualRole,
  children,
}: {
  navigation: NavigationItem[]
  activeView: NavigationView
  onNavigate: (view: NavigationView) => void
  title: string
  profileIcon: ReactNode
  actualRole: UserRole
  children: ReactNode
}) {
  const searchRef = useRef<HTMLInputElement>(null)
  const { user } = useAuth()
  const { applications } = useWorkspace()
  const seenStorageKey = `atlas_seen_apps_${user?.id ?? 'anon'}`
  const [seenApplications, setSeenApplications] = useState(() => ({
    storageKey: seenStorageKey,
    fingerprints: readSeenApplicationFingerprints(seenStorageKey),
  }))
  const [savedCount, setSavedCount] = useState(0)
  const [pendingApprovals, setPendingApprovals] = useState(0)

  useEffect(() => {
    setSeenApplications({
      storageKey: seenStorageKey,
      fingerprints: readSeenApplicationFingerprints(seenStorageKey),
    })
  }, [seenStorageKey])

  const openApplications = useMemo(
    () => applications.filter((application) => !TERMINAL_STATUSES.has(application.status)),
    [applications],
  )
  const openFingerprints = useMemo(
    () => openApplications.map((application) => `${application.id}:${application.updated_at}`),
    [openApplications],
  )

  useEffect(() => {
    if (activeView !== 'applications') return

    const currentFingerprints = seenApplications.storageKey === seenStorageKey
      ? seenApplications.fingerprints
      : readSeenApplicationFingerprints(seenStorageKey)
    const updatedFingerprints = new Set([...currentFingerprints, ...openFingerprints])
    window.localStorage.setItem(seenStorageKey, JSON.stringify([...updatedFingerprints]))
    if (seenApplications.storageKey !== seenStorageKey || updatedFingerprints.size !== currentFingerprints.size) {
      setSeenApplications({ storageKey: seenStorageKey, fingerprints: updatedFingerprints })
    }
  }, [activeView, openFingerprints, seenApplications, seenStorageKey])

  useEffect(() => {
    if (actualRole === 'STUDENT') {
      workflowApi.getSaved().then((items) => setSavedCount(items.length)).catch(() => setSavedCount(0))
    }
  }, [actualRole])

  useEffect(() => {
    if (actualRole === 'PLACEMENT_OFFICER') {
      Promise.all([
        workflowApi.getApprovalCompanies('pending'),
        workflowApi.getApprovalPostings('pending'),
      ]).then(([companies, postings]) => setPendingApprovals(companies.length + postings.length))
        .catch(() => setPendingApprovals(0))
    }
  }, [actualRole])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  const roleName: Record<UserRole, string> = {
    STUDENT: 'Student',
    EMPLOYER: 'Employer',
    PLACEMENT_OFFICER: 'Placement Officer',
  }
  const displayName = user?.full_name || 'Workspace user'
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const sidebarSections: Array<{ label: string; ids: NavigationView[] }> = [
    { label: 'WORKSPACE', ids: ['overview', 'applications', 'interviews', 'saved'] },
    { label: 'MANAGEMENT', ids: ['companies', 'profiles', 'postings', 'approvals'] },
    { label: 'SYSTEM', ids: ['settings'] },
  ]
  const seenFingerprints = seenApplications.storageKey === seenStorageKey
    ? seenApplications.fingerprints
    : new Set<string>()
  const unreadCount = activeView === 'applications'
    ? 0
    : openApplications.filter((application) => !seenFingerprints.has(`${application.id}:${application.updated_at}`)).length
  const countFor = (id: NavigationView) => {
    if (id === 'applications') return unreadCount
    if (id === 'saved') return savedCount
    if (id === 'approvals') return pendingApprovals
    return null
  }

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-white/70 bg-white/55 px-4 py-5 shadow-[8px_0_24px_rgba(50,39,20,0.06)] backdrop-blur-xl lg:block">
        <span className="absolute bottom-5 left-0 top-5 w-[3px] rounded-r-full bg-gradient-to-b from-[#d6b88d] via-[#9a6b26] to-[#4a725b]" aria-hidden="true" />
        <div className="flex items-center gap-3 rounded-xl border border-white/80 bg-white/70 p-3 backdrop-blur-lg">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#d6b88d] bg-[#fbf6ee] text-xs font-semibold text-[#855818]">{initials || 'IA'}</div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">{displayName}</p>
            <p className="truncate text-[10px] text-[var(--text-muted)]">{user?.email}</p>
            <p className="mt-1 inline-flex rounded-full border border-amber-800/20 bg-amber-800/[0.05] px-2 py-0.5 text-[9px] text-[var(--accent-amber)]">
              {roleName[actualRole]}
            </p>
          </div>
        </div>
        <nav className="mt-6 space-y-5" aria-label="Primary navigation">
          {sidebarSections.map((section) => {
            const items = navigation.filter((item) => section.ids.includes(item.id))
            if (items.length === 0) return null
            return (
              <div key={section.label}>
                <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">{section.label}</p>
                <div className="space-y-1">
                  {items.map(({ id, label, icon: Icon }) => {
                    const count = countFor(id)
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onNavigate(id)}
                        aria-current={activeView === id ? 'page' : undefined}
                        className={`quiet-transition flex w-full items-center rounded-xl px-3 py-2.5 text-sm ${
                          activeView === id
                            ? 'border border-white/90 bg-white/85 shadow-sm text-[var(--text-primary)]'
                            : 'border border-transparent text-[var(--text-secondary)] hover:border-[var(--hairline)] hover:bg-[#f6f4ef] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                        <span className="ml-3">{label}</span>
                        {count != null && count > 0 && (
                          <span className="font-mono-code tabular ml-auto min-w-5 rounded-full border border-[#d6b88d] bg-[#fbf6ee] px-1.5 py-0.5 text-center text-[9px] font-semibold text-[#855818]">
                            {count}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>
      </aside>

      <div className="lg:pl-[236px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[var(--hairline)] bg-white/95 px-5 shadow-[0_4px_18px_rgba(50,39,20,0.035)] md:px-8">
          <div className="flex items-center gap-3">
            <button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)] bg-white text-[var(--text-secondary)] lg:hidden" aria-label="Open navigation">
              <Menu size={18} aria-hidden="true" />
            </button>
            <div>
              <p className="text-[11px] uppercase tracking-[0.17em] text-[var(--text-muted)]">Workspace</p>
              <h1 className="mt-0.5 text-[15px] font-semibold tracking-tight">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              aria-label={`Authenticated role: ${roleName[actualRole]}`}
              className="max-w-[112px] truncate rounded-full border border-amber-800/20 bg-amber-800/[0.05] px-2 py-1 text-[10px] text-[var(--accent-amber)] sm:max-w-none sm:px-2.5 sm:text-xs"
            >
              {roleName[actualRole]}
            </span>
            <label className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={15} aria-hidden="true" />
              <input ref={searchRef} type="search" placeholder="Search workspace" className="h-9 w-[220px] rounded-lg border border-[var(--hairline)] bg-[#fcfbf8] pl-9 pr-[58px] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]" />
              <kbd className="font-mono-code absolute right-2 top-1/2 -translate-y-1/2 rounded border border-[var(--hairline)] bg-white px-1.5 py-0.5 text-[9px] text-[var(--text-muted)]">
                {navigator.platform.toLowerCase().includes('mac') ? '⌘K' : 'Ctrl K'}
              </kbd>
            </label>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)] bg-white text-[var(--text-secondary)]" aria-label="Notifications">
              <Bell size={16} aria-hidden="true" />
            </button>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-amber-700/20 bg-amber-700/[0.06] text-[var(--accent-amber)]" aria-label="Open profile">{profileIcon}</button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-5 py-6 md:px-8 md:py-8">
          {children}
        </main>

        <nav className="fixed bottom-3 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 overflow-x-auto rounded-2xl border border-[var(--hairline-strong)] bg-white/95 p-1.5 shadow-xl lg:hidden" aria-label="Mobile navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-label={label}
              aria-current={activeView === id ? 'page' : undefined}
              className={`grid h-10 min-w-11 place-items-center rounded-xl quiet-transition ${activeView === id ? 'bg-amber-700/[0.08] text-[var(--accent-amber)]' : 'text-[var(--text-muted)]'}`}
            >
              <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}
