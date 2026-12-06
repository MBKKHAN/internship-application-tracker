import { useState } from 'react'
import { Building2, LayoutDashboard, Settings, TableProperties, UserRound } from 'lucide-react'
import { AppShell } from './components/AppShell'
import { PipelineOverview } from './views/PipelineOverview'
import { ApplicationsView } from './views/ApplicationsView'
import { CompaniesView } from './views/CompaniesView'
import { AuthSettingsView } from './views/AuthSettingsView'
import { AuthView } from './views/AuthView'
import { useAuth } from './auth/AuthContext'

export type NavigationView = 'overview' | 'applications' | 'companies' | 'settings'

const navigation = [
  { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard },
  { id: 'applications' as const, label: 'Applications', icon: TableProperties },
  { id: 'companies' as const, label: 'Companies', icon: Building2 },
  { id: 'settings' as const, label: 'Auth & Settings', icon: Settings },
]

function App() {
  const { user, loading } = useAuth()
  const [activeView, setActiveView] = useState<NavigationView>('overview')
  const viewTitle: Record<NavigationView, string> = {
    overview: 'Pipeline overview',
    applications: 'Applications',
    companies: 'Company profiles',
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
      navigation={navigation}
      activeView={activeView}
      onNavigate={setActiveView}
      title={viewTitle[activeView]}
      profileIcon={<UserRound size={17} aria-hidden="true" />}
    >
      {activeView === 'overview' && <PipelineOverview />}
      {activeView === 'applications' && <ApplicationsView />}
      {activeView === 'companies' && <CompaniesView />}
      {activeView === 'settings' && <AuthSettingsView />}
    </AppShell>
  )
}

export default App
