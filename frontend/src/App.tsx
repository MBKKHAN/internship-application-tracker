import { useEffect, useState } from 'react'
import { Bookmark, Building2, CalendarClock, LayoutDashboard, Settings, TableProperties, UserRound, BriefcaseBusiness } from 'lucide-react'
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
import { useAuth } from './auth/AuthContext'
import type { UserRole } from './api/types'

export type NavigationView = 'overview' | 'applications' | 'companies' | 'profiles' | 'postings' | 'saved' | 'interviews' | 'settings'

const navigation: { id: NavigationView; label: string; icon: typeof LayoutDashboard; roles: UserRole[] }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['STUDENT'] },
  { id: 'applications', label: 'Applications', icon: TableProperties, roles: ['STUDENT'] },
  { id: 'companies', label: 'Companies', icon: Building2, roles: ['STUDENT'] },
  { id: 'profiles', label: 'Profiles', icon: UserRound, roles: ['STUDENT', 'EMPLOYER', 'PLACEMENT_OFFICER'] },
  { id: 'postings', label: 'Postings', icon: BriefcaseBusiness, roles: ['STUDENT', 'EMPLOYER', 'PLACEMENT_OFFICER'] },
  { id: 'saved', label: 'Saved', icon: Bookmark, roles: ['STUDENT'] },
  { id: 'interviews', label: 'Interviews', icon: CalendarClock, roles: ['STUDENT', 'EMPLOYER'] },
  { id: 'settings', label: 'Settings', icon: Settings, roles: ['STUDENT', 'EMPLOYER', 'PLACEMENT_OFFICER'] },
]

function App() {
  const { user, loading } = useAuth()
  const [activeView, setActiveView] = useState<NavigationView>('overview')
  const actualRole = user?.role ?? 'STUDENT'
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null)
  useEffect(() => setPreviewRole(null), [actualRole])
  const role = previewRole ?? actualRole
  const visibleNavigation = navigation.filter((item) => item.roles.includes(role))
  const visibleView = visibleNavigation.some((item) => item.id === activeView)
    ? activeView
    : visibleNavigation[0]?.id ?? 'settings'
  const viewTitle: Record<NavigationView, string> = {
    overview: 'Pipeline overview',
    applications: 'Applications',
    companies: 'Company profiles',
    profiles: 'Profiles',
    postings: 'Internship postings',
    saved: 'Saved internships',
    interviews: 'Interview schedule',
    settings: 'Account & settings',
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center">
        <div className="glass-panel h-12 w-12 animate-pulse rounded-full" aria-label="Loading workspace" />
      </main>
    )
  }
  if (!user) return <AuthView />

  return (
    <AppShell
      navigation={visibleNavigation}
      activeView={visibleView}
      onNavigate={setActiveView}
      title={viewTitle[visibleView]}
      profileIcon={<UserRound size={17} aria-hidden="true" />}
      actualRole={actualRole}
      displayRole={role}
      onDisplayRoleChange={(nextRole) => setPreviewRole(nextRole === actualRole ? null : nextRole)}
    >
      {visibleView === 'overview' && <PipelineOverview />}
      {visibleView === 'applications' && <ApplicationsView />}
      {visibleView === 'companies' && <CompaniesView />}
      {visibleView === 'profiles' && <ProfilesView />}
      {visibleView === 'postings' && <PostingsView />}
      {visibleView === 'saved' && <SavedView />}
      {visibleView === 'interviews' && <InterviewsView />}
      {visibleView === 'settings' && <AuthSettingsView />}
    </AppShell>
  )
}

export default App
