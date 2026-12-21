
import { useState } from 'react'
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
  { id: 'postings', label: 'Browse Internships', icon: BriefcaseBusiness, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'applications', label: 'Applications', icon: TableProperties, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'saved', label: 'Saved Internships', icon: Bookmark, roles: ['STUDENT'] },
  { id: 'interviews', label: 'Interviews', icon: CalendarClock, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'approvals', label: 'Approvals', icon: ClipboardCheck, roles: ['PLACEMENT_OFFICER'] },
  { id: 'settings', label: 'Settings', icon: Settings, roles: ['STUDENT', 'EMPLOYER', 'PLACEMENT_OFFICER'] },
]

function App() {
  const { user, loading } = useAuth()
  const [activeView, setActiveView] = useState<NavigationView>('overview')

  const viewTitle: Record<NavigationView, string> = {
    overview: 'Pipeline overview',
    applications: 'Applications',
    companies: 'Company profiles',
    profiles: 'Profiles',
    postings: 'Browse Internships',
    saved: 'Saved Internships',
    interviews: 'Interview schedule',
    approvals: 'Approvals',
    settings: 'Account & settings',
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

  if (!user) return <AuthView />

  const actualRole = user.role
  const visibleNavigation = navigation.filter((item) =>
    item.roles.includes(actualRole),
  )

  const visibleView = visibleNavigation.some((item) => item.id === activeView)
    ? activeView
    : visibleNavigation[0]?.id ?? 'settings'

  return (
    <AppShell
      navigation={visibleNavigation}
      activeView={visibleView}
      onNavigate={setActiveView}
      title={viewTitle[visibleView]}
      profileIcon={<UserRound size={17} aria-hidden="true" />}
      actualRole={actualRole}
    >
      {visibleView === 'overview' && (
        <PipelineOverview onNavigate={setActiveView} />
      )}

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
