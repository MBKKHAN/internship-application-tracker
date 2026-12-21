import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import {
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ClipboardCheck,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
  X,
} from 'lucide-react'
import type { NavigationView } from '../App'
import type { UserRole } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { useWorkspace } from '../data/WorkspaceContext'
import { workflowApi } from '../api/workflows'

type NavigationItem = {
  id: NavigationView
  label: string
  icon: ComponentType<{
    size?: number
    strokeWidth?: number
    'aria-hidden'?: 'true' | 'false'
  }>
}

const TERMINAL_STATUSES = new Set(['offer', 'rejected', 'withdrawn'])

function readSeenApplicationFingerprints(storageKey: string): Set<string> {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(storageKey) ?? '[]',
    )

    if (!Array.isArray(parsed)) return new Set()

    return new Set(
      parsed.filter((item): item is string => typeof item === 'string'),
    )
  } catch {
    return new Set()
  }
}

export function AppShell({
  navigation,
  activeView,
  onNavigate,
  title,
  actualRole,
  children,
}: {
  navigation: NavigationItem[]
  activeView: NavigationView
  onNavigate: (view: NavigationView) => void
  title: string
  profileIcon?: ReactNode
  actualRole: UserRole
  children: ReactNode
}) {
  const searchRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const notificationRef = useRef<HTMLDivElement>(null)

  const { user, logout } = useAuth()
  const { applications } = useWorkspace()

  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [seenApplications, setSeenApplications] = useState(() => {
    const storageKey = `atlas_seen_apps_${user?.id ?? 'anon'}`

    return {
      storageKey,
      fingerprints: readSeenApplicationFingerprints(storageKey),
    }
  })

  const [savedCount, setSavedCount] = useState(0)
  const [pendingApprovals, setPendingApprovals] = useState(0)

  const seenStorageKey = `atlas_seen_apps_${user?.id ?? 'anon'}`

  useEffect(() => {
    setSeenApplications({
      storageKey: seenStorageKey,
      fingerprints: readSeenApplicationFingerprints(seenStorageKey),
    })
  }, [seenStorageKey])

  const openApplications = useMemo(
    () =>
      applications.filter(
        (application) => !TERMINAL_STATUSES.has(application.status),
      ),
    [applications],
  )

  const openFingerprints = useMemo(
    () =>
      openApplications.map(
        (application) => `${application.id}:${application.updated_at}`,
      ),
    [openApplications],
  )

  useEffect(() => {
    if (activeView !== 'applications') return

    const current =
      seenApplications.storageKey === seenStorageKey
        ? seenApplications.fingerprints
        : readSeenApplicationFingerprints(seenStorageKey)

    const updated = new Set([...current, ...openFingerprints])

    window.localStorage.setItem(
      seenStorageKey,
      JSON.stringify([...updated]),
    )

    if (
      seenApplications.storageKey !== seenStorageKey ||
      updated.size !== current.size
    ) {
      setSeenApplications({
        storageKey: seenStorageKey,
        fingerprints: updated,
      })
    }
  }, [
    activeView,
    openFingerprints,
    seenApplications,
    seenStorageKey,
  ])

  useEffect(() => {
    if (actualRole !== 'STUDENT') {
      setSavedCount(0)
      return
    }

    let active = true

    workflowApi
      .getSaved()
      .then((items) => {
        if (active) setSavedCount(items.length)
      })
      .catch(() => {
        if (active) setSavedCount(0)
      })

    return () => {
      active = false
    }
  }, [actualRole, user?.id])

  useEffect(() => {
    if (actualRole !== 'PLACEMENT_OFFICER') {
      setPendingApprovals(0)
      return
    }

    let active = true

    Promise.all([
      workflowApi.getApprovalCompanies('pending'),
      workflowApi.getApprovalPostings('pending'),
    ])
      .then(([companies, postings]) => {
        if (active) {
          setPendingApprovals(companies.length + postings.length)
        }
      })
      .catch(() => {
        if (active) setPendingApprovals(0)
      })

    return () => {
      active = false
    }
  }, [actualRole, user?.id])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }

      if (event.key === 'Escape') {
        setProfileMenuOpen(false)
        setNotificationOpen(false)
        setMobileMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleShortcut)

    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    const closePanels = (event: MouseEvent) => {
      const target = event.target as Node

      if (menuRef.current && !menuRef.current.contains(target)) {
        setProfileMenuOpen(false)
      }

      if (
        notificationRef.current &&
        !notificationRef.current.contains(target)
      ) {
        setNotificationOpen(false)
      }
    }

    document.addEventListener('mousedown', closePanels)

    return () => document.removeEventListener('mousedown', closePanels)
  }, [])

  useEffect(() => {
    setProfileMenuOpen(false)
    setNotificationOpen(false)
    setMobileMenuOpen(false)
  }, [activeView])

  const roleName: Record<UserRole, string> = {
    STUDENT: 'Student',
    EMPLOYER: 'Employer',
    PLACEMENT_OFFICER: 'Placement Officer',
  }

  const displayName = user?.full_name || 'Workspace user'

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  const sidebarSections: Array<{
    label: string
    ids: NavigationView[]
  }> = [
    {
      label: 'WORKSPACE',
      ids: ['overview', 'applications', 'interviews', 'saved'],
    },
    {
      label: 'MANAGEMENT',
      ids: ['companies', 'profiles', 'postings', 'approvals'],
    },
    {
      label: 'SYSTEM',
      ids: ['settings'],
    },
  ]

  const seenFingerprints =
    seenApplications.storageKey === seenStorageKey
      ? seenApplications.fingerprints
      : new Set<string>()

  const unreadCount =
    activeView === 'applications'
      ? 0
      : openApplications.filter(
          (application) =>
            !seenFingerprints.has(
              `${application.id}:${application.updated_at}`,
            ),
        ).length

  const countFor = (id: NavigationView) => {
    if (id === 'applications') return unreadCount
    if (id === 'saved') return savedCount
    if (id === 'approvals') return pendingApprovals
    return null
  }

  const activityItems = [
    ...(unreadCount > 0
      ? [
          {
            title: 'Application updates',
            description: `${unreadCount} application${unreadCount === 1 ? '' : 's'} may need your attention.`,
            destination: 'applications' as NavigationView,
            icon: ClipboardCheck,
          },
        ]
      : []),
    ...(actualRole === 'STUDENT' && savedCount > 0
      ? [
          {
            title: 'Saved internships',
            description: `You have ${savedCount} saved internship${savedCount === 1 ? '' : 's'}.`,
            destination: 'saved' as NavigationView,
            icon: Bookmark,
          },
        ]
      : []),
    ...(actualRole === 'PLACEMENT_OFFICER' && pendingApprovals > 0
      ? [
          {
            title: 'Pending approvals',
            description: `${pendingApprovals} compan${pendingApprovals === 1 ? 'y or posting is' : 'ies or postings are'} waiting for review.`,
            destination: 'approvals' as NavigationView,
            icon: ClipboardCheck,
          },
        ]
      : []),
  ]

  const navigateToProfile = () => {
    const profileView = navigation.some((item) => item.id === 'profiles')
      ? 'profiles'
      : 'settings'

    onNavigate(profileView)
    setProfileMenuOpen(false)
  }

  const navigateToSettings = () => {
    onNavigate('settings')
    setProfileMenuOpen(false)
  }

  const signOut = () => {
    setProfileMenuOpen(false)
    logout()
  }

  const selectNavigation = (view: NavigationView) => {
    onNavigate(view)
    setMobileMenuOpen(false)
    setNotificationOpen(false)
    setProfileMenuOpen(false)
  }

  const renderSidebarNavigation = () =>
    sidebarSections.map((section) => {
      const items = navigation.filter((item) =>
        section.ids.includes(item.id),
      )

      if (items.length === 0) return null

      return (
        <div key={section.label}>
          <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {section.label}
          </p>

          <div className="space-y-1">
            {items.map(({ id, label, icon: Icon }) => {
              const count = countFor(id)

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectNavigation(id)}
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
    })

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-white/70 bg-white/55 px-4 py-5 shadow-[8px_0_24px_rgba(50,39,20,0.06)] backdrop-blur-xl lg:block">
        <span
          className="absolute bottom-5 left-0 top-5 w-[3px] rounded-r-full bg-gradient-to-b from-[#d6b88d] via-[#9a6b26] to-[#4a725b]"
          aria-hidden="true"
        />

        <div className="flex items-center gap-3 rounded-xl border border-white/80 bg-white/70 p-3 backdrop-blur-lg">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#d6b88d] bg-[#fbf6ee] text-xs font-semibold text-[#855818]">
            {initials || 'IA'}
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">
              {displayName}
            </p>
            <p className="truncate text-[10px] text-[var(--text-muted)]">
              {user?.email}
            </p>
            <p className="mt-1 inline-flex rounded-full border border-amber-800/20 bg-amber-800/[0.05] px-2 py-0.5 text-[9px] text-[var(--accent-amber)]">
              {roleName[actualRole]}
            </p>
          </div>
        </div>

        <nav className="mt-6 space-y-5" aria-label="Primary navigation">
          {renderSidebarNavigation()}
        </nav>
      </aside>

      <div className="lg:pl-[236px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[var(--hairline)] bg-white/95 px-5 shadow-[0_4px_18px_rgba(50,39,20,0.035)] md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)] bg-white text-[var(--text-secondary)] lg:hidden"
              aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X size={18} aria-hidden="true" />
              ) : (
                <Menu size={18} aria-hidden="true" />
              )}
            </button>

            <div>
              <p className="text-[11px] uppercase tracking-[0.17em] text-[var(--text-muted)]">
                Workspace
              </p>
              <h1 className="mt-0.5 text-[15px] font-semibold tracking-tight">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="max-w-[112px] truncate rounded-full border border-amber-800/20 bg-amber-800/[0.05] px-2 py-1 text-[10px] text-[var(--accent-amber)] sm:max-w-none sm:px-2.5 sm:text-xs">
              {roleName[actualRole]}
            </span>

            <label className="relative hidden md:block">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                size={15}
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                type="search"
                placeholder="Search workspace"
                className="h-9 w-[220px] rounded-lg border border-[var(--hairline)] bg-[#fcfbf8] pl-9 pr-[58px] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <kbd className="font-mono-code absolute right-2 top-1/2 -translate-y-1/2 rounded border border-[var(--hairline)] bg-white px-1.5 py-0.5 text-[9px] text-[var(--text-muted)]">
                {navigator.platform.toLowerCase().includes('mac')
                  ? '⌘K'
                  : 'Ctrl K'}
              </kbd>
            </label>

            <div className="relative" ref={notificationRef}>
              <button
                type="button"
                onClick={() => {
                  setNotificationOpen((open) => !open)
                  setProfileMenuOpen(false)
                }}
                aria-label={`Activity notifications${activityItems.length ? `, ${activityItems.length} items` : ''}`}
                aria-expanded={notificationOpen}
                className="relative grid h-10 w-10 place-items-center rounded-full border border-[var(--hairline)] bg-white text-[var(--text-secondary)] hover:bg-[#f6f4ef]"
              >
                <Bell size={17} aria-hidden="true" />
                {activityItems.length > 0 && (
                  <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full border border-white bg-[#9a6b26] px-1 text-[9px] font-semibold text-white">
                    {activityItems.length}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-xl border border-[var(--hairline-strong)] bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        Activity
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Workspace items needing attention
                      </p>
                    </div>
                    <Bell size={16} className="text-[var(--accent-amber)]" />
                  </div>

                  {activityItems.length > 0 ? (
                    <div className="divide-y divide-[var(--hairline)]">
                      {activityItems.map((item) => {
                        const Icon = item.icon

                        return (
                          <button
                            key={item.title}
                            type="button"
                            onClick={() => selectNavigation(item.destination)}
                            className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[#f8f6f1]"
                          >
                            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#f7f1e7] text-[#855818]">
                              <Icon size={16} aria-hidden="true" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-[var(--text-primary)]">
                                {item.title}
                              </span>
                              <span className="mt-1 block text-xs leading-5 text-[var(--text-secondary)]">
                                {item.description}
                              </span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="px-4 py-8 text-center">
                      <Check
                        size={22}
                        className="mx-auto text-[var(--accent-emerald)]"
                      />
                      <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                        You're all caught up
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        No workspace activity needs your attention.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false)
                  onNavigate('settings')
                }}
                aria-label="Open settings"
                className="flex h-10 items-center gap-2 rounded-full border border-amber-700/20 bg-amber-700/[0.06] px-2.5 text-[var(--accent-amber)]"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/80">
                  <UserRound size={16} aria-hidden="true" />
                </span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-[var(--hairline-strong)] bg-white p-1.5 shadow-xl">
                  <div className="border-b border-[var(--hairline)] px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {user?.email}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--accent-amber)]">
                      {roleName[actualRole]}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={navigateToProfile}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--text-secondary)] hover:bg-[#f6f4ef] hover:text-[var(--text-primary)]"
                  >
                    <UserRound size={16} aria-hidden="true" />
                    Profile
                  </button>

                  <button
                    type="button"
                    onClick={navigateToSettings}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--text-secondary)] hover:bg-[#f6f4ef] hover:text-[var(--text-primary)]"
                  >
                    <Settings size={16} aria-hidden="true" />
                    Settings
                  </button>

                  <div className="my-1 border-t border-[var(--hairline)]" />

                  <button
                    type="button"
                    onClick={signOut}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button
              type="button"
              aria-label="Close navigation overlay"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/25"
            />

            <aside className="absolute inset-y-0 left-0 w-[min(290px,85vw)] overflow-y-auto border-r border-[var(--hairline)] bg-[#fffdfa] px-4 py-5 shadow-2xl">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{displayName}</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {roleName[actualRole]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)]"
                >
                  <X size={17} />
                </button>
              </div>

              <nav className="space-y-5" aria-label="Mobile primary navigation">
                {renderSidebarNavigation()}
              </nav>
            </aside>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1500px] px-5 py-6 md:px-8 md:py-8">
          {children}
        </main>

        <nav
          className="fixed bottom-3 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 overflow-x-auto rounded-2xl border border-[var(--hairline-strong)] bg-white/95 p-1.5 shadow-xl lg:hidden"
          aria-label="Mobile quick navigation"
        >
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectNavigation(id)}
              aria-label={label}
              aria-current={activeView === id ? 'page' : undefined}
              className={`grid h-10 min-w-11 place-items-center rounded-xl quiet-transition ${
                activeView === id
                  ? 'bg-amber-700/[0.08] text-[var(--accent-amber)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}