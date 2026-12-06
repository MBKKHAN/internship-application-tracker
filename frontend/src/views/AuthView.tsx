import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import type { ApiError } from '../api/client'
import type { RegistrationRole } from '../api/types'

export function AuthView() {
  const { login, register, sessionExpired, dismissSessionExpired } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [registrationRole, setRegistrationRole] = useState<RegistrationRole>('STUDENT')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'register') await register(fullName, email, password, registrationRole)
      else await login(email, password)
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Authentication could not be completed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <section className="glass-panel w-full max-w-[420px] rounded-[20px] p-6 md:p-8" aria-labelledby="auth-title">
        <div className="grid h-10 w-10 place-items-center rounded-[12px] border border-cyan-200/15 bg-cyan-200/[0.07] text-xs font-semibold text-[var(--accent-cyan)]">IA</div>
        <p className="mt-7 text-xs uppercase tracking-[0.18em] text-[var(--text-muted)]">Internship Atlas</p>
        <h1 id="auth-title" className="mt-2 text-2xl font-semibold tracking-tight">
          {mode === 'login' ? 'Welcome back' : 'Create your workspace'}
        </h1>

        {sessionExpired && (
          <div className="mt-5 rounded-xl border border-[var(--hairline-strong)] bg-cyan-100/[0.04] px-4 py-3 text-sm text-[var(--text-secondary)]">
            <div className="flex items-start justify-between gap-3">
              <span>Your session expired. Please sign in again.</span>
              <button type="button" onClick={dismissSessionExpired} className="text-[var(--text-muted)]" aria-label="Dismiss session message">x</button>
            </div>
          </div>
        )}

        <form className="mt-6 space-y-4" onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label className="block text-sm text-[var(--text-secondary)]">Full name
                <input required minLength={1} maxLength={200} value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-[var(--text-primary)]" />
              </label>
              <label className="block text-sm text-[var(--text-secondary)]">Account role
                <select
                  value={registrationRole}
                  onChange={(event) => {
                    if (event.target.value === 'STUDENT' || event.target.value === 'EMPLOYER') {
                      setRegistrationRole(event.target.value)
                    }
                  }}
                  className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline)] bg-[#0b111a] px-3 text-[var(--text-primary)]"
                >
                  <option value="STUDENT">Student</option>
                  <option value="EMPLOYER">Employer</option>
                  <option value="PLACEMENT_OFFICER" disabled>Placement Officer — admin-provisioned</option>
                </select>
                <span className="mt-1 block text-xs text-[var(--text-muted)]">Placement Officer accounts are provisioned by an administrator.</span>
              </label>
            </>
          )}
          <label className="block text-sm text-[var(--text-secondary)]">Email
            <input required type="email" minLength={3} maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-[var(--text-primary)]" />
          </label>
          <label className="block text-sm text-[var(--text-secondary)]">Password
            <input required type="password" minLength={mode === 'register' ? 8 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-[var(--text-primary)]" />
          </label>
          {error && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-sm text-[#d5adb5]">{error}</p>}
          <button disabled={submitting} type="submit" className="quiet-transition h-11 w-full rounded-lg border border-cyan-200/15 bg-cyan-200/[0.09] text-sm font-medium text-[var(--accent-cyan)] disabled:opacity-50">
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null) }}
          className="mt-5 w-full text-center text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          {mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}
        </button>
      </section>
    </main>
  )
}
