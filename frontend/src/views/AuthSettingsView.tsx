import { GlassCard } from '../components/primitives'

export function AuthSettingsView() {
  return (
    <div className="max-w-3xl space-y-5">
      <div><p className="text-sm text-[var(--text-secondary)]">Workspace preferences</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Auth & settings</h2></div>
      <GlassCard className="p-5 md:p-6">
        <h3 className="font-semibold">Profile</h3>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="text-sm text-[var(--text-secondary)]">Full name
            <input className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-[var(--text-primary)]" defaultValue="Student One" />
          </label>
          <label className="text-sm text-[var(--text-secondary)]">Email
            <input className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-[var(--text-primary)]" defaultValue="student@example.com" readOnly />
          </label>
        </div>
      </GlassCard>
      <GlassCard className="p-5 md:p-6">
        <h3 className="font-semibold">Session</h3>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Authentication is managed through secure FastAPI bearer tokens.</p>
        <button type="button" className="quiet-transition mt-5 h-10 rounded-lg border border-[var(--hairline-strong)] px-4 text-sm text-[var(--text-primary)]">Sign out</button>
      </GlassCard>
    </div>
  )
}
