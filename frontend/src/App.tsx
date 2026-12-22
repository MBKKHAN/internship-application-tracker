import { useEffect, useState } from 'react'
import {
  Bookmark,
  Building2,
  CalendarClock,
  ClipboardCheck,
  LayoutDashboard,
  Settings,
  TableProperties,
  UserRound,
  BriefcaseBusiness,
} from 'lucide-react'
import { AppShell } from './components/AppShell'
import { PipelineOverview } from './views/PipelineOverview'
import { ApplicationsView } from './views/ApplicationsView'
import { CompaniesView } from './views/CompaniesView'
import { AuthSettingsView } from './views/AuthSettingsView'
import { AuthView } from './views/AuthView'
import { LandingView } from './views/LandingView'
import { ProfilesView } from './views/ProfilesView'
import { PostingsView } from './views/PostingsView'
import { SavedView } from './views/SavedView'
import { InterviewsView } from './views/InterviewsView'
import { ApprovalsView } from './views/ApprovalsView'
import { useAuth } from './auth/AuthContext'
import type { UserRole } from './api/types'

export type NavigationView =
  | 'overview'
  | 'applications'
  | 'companies'
  | 'profiles'
  | 'postings'
  | 'saved'
  | 'interviews'
  | 'approvals'
  | 'settings'

const navigation: {
  id: NavigationView
  label: string
  icon: typeof LayoutDashboard
  roles: UserRole[]
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['STUDENT', 'EMPLOYER', 'PLACEMENT_OFFICER'] },
  { id: 'companies', label: 'Companies', icon: Building2, roles: ['STUDENT'] },
  { id: 'profiles', label: 'Profiles', icon: UserRound, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'postings', label: 'Postings', icon: BriefcaseBusiness, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'applications', label: 'Applications', icon: TableProperties, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'saved', label: 'Saved', icon: Bookmark, roles: ['STUDENT'] },
  { id: 'interviews', label: 'Interviews', icon: CalendarClock, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'approvals', label: 'Approvals', icon: ClipboardCheck, roles: ['PLACEMENT_OFFICER'] },
  { id: 'settings', label: 'Settings', icon: Settings, roles: ['STUDENT', 'EMPLOYER', 'PLACEMENT_OFFICER'] },
]

function App() {
  const { user, loading, logout } = useAuth()
  const [activeView, setActiveView] = useState<NavigationView>('overview')
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null)

  useEffect(() => {
    setActiveView('overview')
    if (user?.id === undefined) setAuthMode(null)
  }, [user?.id, user?.role])

  const viewTitle: Record<NavigationView, string> = {
    overview: 'Dashboard',
    applications: 'Applications',
    companies: 'Company profiles',
    profiles: 'Profile',
    postings: 'Internship opportunities',
    saved: 'Saved internships',
    interviews: 'Interview schedule',
    approvals: 'Approvals',
    settings: 'Settings',
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center">
        <div
          className="glass-panel h-12 w-12 animate-pulse rounded-full"
          aria-label="Loading workspace"
        />
      </main>
    )
  }

  if (!user) {
    if (authMode === null) {
      return (
        <LandingView
          onSignIn={() => setAuthMode('login')}
          onRegister={() => setAuthMode('register')}
        />
      )
    }

    return (
      <AuthView
        key={authMode}
        initialMode={authMode}
        onBackToOverview={() => setAuthMode(null)}
      />
    )
  }

  if (
    user.role === 'PLACEMENT_OFFICER'
    && user.officer_approval_status !== 'approved'
  ) {
    const rejected = user.officer_approval_status === 'rejected'
    return (
      <main className="grid min-h-screen place-items-center px-5 py-10">
        <section className="glass-panel w-full max-w-xl rounded-[28px] p-7 sm:p-10" aria-labelledby="officer-status-title">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#0f766e]/15 bg-[#0f766e]/[0.07] text-[#0f766e]">
            <ClipboardCheck size={23} aria-hidden="true" />
          </div>
          <p className="mt-7 text-xs font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
            Placement Officer access
          </p>
          <h1 id="officer-status-title" className="mt-2 text-2xl font-semibold tracking-tight text-[#0f2133]">
            {rejected ? 'Request not approved' : 'Approval is in progress'}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#3b556e]">
            {rejected
              ? 'Your Placement Officer request was rejected. You can contact your placement office for more information.'
              : 'Your account is pending review by an active Placement Officer. Officer workspace features will be available after approval.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#8da9bd]/20 pt-5">
            <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize ${
              rejected
                ? 'border-rose-700/20 bg-rose-700/[0.05] text-[var(--accent-rose)]'
                : 'border-amber-700/20 bg-amber-700/[0.06] text-[var(--accent-amber)]'
            }`}>
              {user.officer_approval_status}
            </span>
            <button
              type="button"
              onClick={logout}
              className="quiet-transition rounded-full border border-[#8da9bd]/35 bg-white/65 px-5 py-2.5 text-sm font-semibold text-[#3b556e] hover:bg-white"
            >
              Sign out
            </button>
          </div>
        </section>
      </main>
    )
  }

  const actualRole = user.role
  const visibleNavigation = navigation.filter(
    (item) => item.roles.includes(actualRole),
  )

  const visibleView = visibleNavigation.some(
    (item) => item.id === activeView,
  )
    ? activeView
    : 'overview'

  return (
    <AppShell
      navigation={visibleNavigation}
      activeView={visibleView}
      onNavigate={setActiveView}
      title={viewTitle[visibleView]}
      actualRole={actualRole}
    >
      {visibleView === 'overview' && <PipelineOverview />}

      {visibleView === 'applications' && (
        <ApplicationsView
          onNavigateToInterviews={(applicationId) => {
            window.sessionStorage.setItem(
              'interview_application_id',
              String(applicationId),
            )
            setActiveView('interviews')
          }}
        />
      )}

      {visibleView === 'companies' && <CompaniesView />}
      {visibleView === 'profiles' && <ProfilesView />}
      {visibleView === 'postings' && <PostingsView />}
      {visibleView === 'saved' && <SavedView />}
      {visibleView === 'interviews' && <InterviewsView />}
      {visibleView === 'approvals' && <ApprovalsView />}
      {visibleView === 'settings' && <AuthSettingsView />}
    </AppShell>
  )
}

export default App