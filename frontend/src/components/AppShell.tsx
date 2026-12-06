import type { ComponentType, ReactNode } from 'react'
import { Bell, Menu, Search } from 'lucide-react'
import type { NavigationView } from '../App'
import type { UserRole } from '../api/types'

type NavigationItem = {
  id: NavigationView
  label: string
  icon: ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: 'true' | 'false' }>
}

export function AppShell({
  navigation,
  activeView,
  onNavigate,
  title,
  profileIcon,
  actualRole,
  displayRole,
  onDisplayRoleChange,
  children,
}: {
  navigation: NavigationItem[]
  activeView: NavigationView
  onNavigate: (view: NavigationView) => void
  title: string
  profileIcon: ReactNode
  actualRole: UserRole
  displayRole: UserRole
  onDisplayRoleChange: (role: UserRole) => void
  children: ReactNode
}) {
  const isRolePreview = actualRole !== displayRole
  const roleName: Record<UserRole, string> = {
    STUDENT: 'Student',
    EMPLOYER: 'Employer',
    PLACEMENT_OFFICER: 'Placement Officer',
  }

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-[var(--hairline)] bg-white px-4 py-5 shadow-[8px_0_24px_rgba(50,39,20,0.04)] lg:block">
        <div className="flex h-12 items-center px-3">
          <div className="grid h-8 w-8 place-items-center rounded-[10px] border border-amber-700/20 bg-amber-700/[0.06] text-[11px] font-semibold text-[var(--accent-amber)]">IA</div>
          <div className="ml-3">
            <p className="text-sm font-semibold tracking-tight">Internship Atlas</p>
            <p className="text-[11px] text-[var(--text-muted)]">Application workspace</p>
            <p className="mt-1 text-[10px] text-[var(--accent-amber)]">Signed in · {roleName[actualRole]}</p>
          </div>
        </div>
        <nav className="mt-8 space-y-1" aria-label="Primary navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={activeView === id ? 'page' : undefined}
              className={`quiet-transition flex w-full items-center rounded-xl px-3 py-2.5 text-sm ${
                activeView === id
                  ? 'border border-amber-700/15 bg-amber-700/[0.06] text-[var(--text-primary)]'
                  : 'border border-transparent text-[var(--text-secondary)] hover:border-[var(--hairline)] hover:bg-[#f6f4ef] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
              <span className="ml-3">{label}</span>
            </button>
          ))}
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
            <label className="flex items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[#fcfbf8] px-2 py-1.5 text-[11px] text-[var(--text-muted)] sm:gap-2 sm:px-2.5">
              <span className="hidden whitespace-nowrap md:inline">Preview role</span>
              <select
                aria-label="Preview workspace role"
                value={displayRole}
                onChange={(event) => onDisplayRoleChange(event.target.value as UserRole)}
                className="max-w-[102px] bg-transparent text-xs text-[var(--text-primary)] sm:max-w-[145px]"
              >
                <option value="STUDENT">Student</option>
                <option value="EMPLOYER">Employer</option>
                <option value="PLACEMENT_OFFICER">Placement Officer</option>
              </select>
            </label>
            <span className="hidden rounded-full border border-amber-800/20 bg-amber-800/[0.05] px-2.5 py-1 text-[10px] text-[var(--accent-amber)] md:inline-flex">{roleName[displayRole]}</span>
            <label className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={15} aria-hidden="true" />
              <input type="search" placeholder="Search workspace" className="h-9 w-[220px] rounded-lg border border-[var(--hairline)] bg-[#fcfbf8] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]" />
            </label>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)] bg-white text-[var(--text-secondary)]" aria-label="Notifications">
              <Bell size={16} aria-hidden="true" />
            </button>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-amber-700/20 bg-amber-700/[0.06] text-[var(--accent-amber)]" aria-label="Open profile">{profileIcon}</button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-5 py-6 md:px-8 md:py-8">
          {isRolePreview ? (
            <section className="glass-panel mx-auto max-w-2xl rounded-[18px] border-amber-700/20 p-6 md:p-8" role="status">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--accent-amber)]">Visual role preview</p>
              <h2 className="mt-2 text-xl font-semibold">Previewing {roleName[displayRole]}</h2>
              <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">Navigation is showing the {roleName[displayRole]} workspace. Your authenticated role remains {roleName[actualRole]}; live data and actions are unavailable in this preview.</p>
              <p className="mt-5 text-xs text-[var(--text-muted)]">Available sections: {navigation.map((item) => item.label).join(' · ')}</p>
              <button type="button" onClick={() => onDisplayRoleChange(actualRole)} className="mt-6 h-10 rounded-lg border border-amber-700/25 bg-amber-700/[0.06] px-4 text-sm text-[var(--accent-amber)]">Return to my workspace</button>
            </section>
          ) : children}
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
