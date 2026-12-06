import type { ComponentType, ReactNode } from 'react'
import { Bell, Menu, Search } from 'lucide-react'
import type { NavigationView } from '../App'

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
  children,
}: {
  navigation: NavigationItem[]
  activeView: NavigationView
  onNavigate: (view: NavigationView) => void
  title: string
  profileIcon: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-[var(--hairline)] bg-[#0b1018]/90 px-4 py-5 backdrop-blur-xl lg:block">
        <div className="flex h-12 items-center px-3">
          <div className="grid h-8 w-8 place-items-center rounded-[10px] border border-cyan-200/15 bg-cyan-200/[0.07] text-[11px] font-semibold text-[var(--accent-cyan)]">IA</div>
          <div className="ml-3">
            <p className="text-sm font-semibold tracking-tight">Internship Atlas</p>
            <p className="text-[11px] text-[var(--text-muted)]">Application workspace</p>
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
                  ? 'border border-cyan-200/10 bg-cyan-100/[0.07] text-[var(--text-primary)]'
                  : 'border border-transparent text-[var(--text-secondary)] hover:border-[var(--hairline)] hover:bg-white/[0.025] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
              <span className="ml-3">{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <div className="lg:pl-[236px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[var(--hairline)] bg-[var(--bg-obsidian)]/88 px-5 backdrop-blur-xl md:px-8">
          <div className="flex items-center gap-3">
            <button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)] text-[var(--text-secondary)] lg:hidden" aria-label="Open navigation">
              <Menu size={18} aria-hidden="true" />
            </button>
            <div>
              <p className="text-[11px] uppercase tracking-[0.17em] text-[var(--text-muted)]">Workspace</p>
              <h1 className="mt-0.5 text-[15px] font-semibold tracking-tight">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={15} aria-hidden="true" />
              <input type="search" placeholder="Search workspace" className="h-9 w-[220px] rounded-lg border border-[var(--hairline)] bg-white/[0.025] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]" />
            </label>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)] text-[var(--text-secondary)]" aria-label="Notifications">
              <Bell size={16} aria-hidden="true" />
            </button>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--hairline-strong)] bg-cyan-100/[0.06] text-[var(--accent-cyan)]" aria-label="Open profile">{profileIcon}</button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-5 py-6 md:px-8 md:py-8">{children}</main>

        <nav className="fixed bottom-3 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 overflow-x-auto rounded-2xl border border-[var(--hairline-strong)] bg-[#101721]/95 p-1.5 shadow-2xl backdrop-blur-xl lg:hidden" aria-label="Mobile navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-label={label}
              aria-current={activeView === id ? 'page' : undefined}
              className={`grid h-10 min-w-11 place-items-center rounded-xl quiet-transition ${activeView === id ? 'bg-amber-100/[0.09] text-[var(--accent-amber)]' : 'text-[var(--text-muted)]'}`}
            >
              <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}
