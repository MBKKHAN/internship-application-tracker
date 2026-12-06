import { useCallback, useMemo, useState } from 'react'
import { Bookmark, Trash2 } from 'lucide-react'
import { apiClient, type ApiError } from '../api/client'
import { workflowApi } from '../api/workflows'
import type { Application, SavedPosting } from '../api/types'
import { GlassCard } from '../components/primitives'
import { useAsyncResource } from '../data/useAsyncResource'
import { useAuth } from '../auth/AuthContext'

function availability(posting: SavedPosting): { label: string; tone: string } {
  if (posting.is_expired) return { label: 'Expired', tone: 'border-rose-300/25 bg-rose-300/[0.07] text-[var(--accent-rose)]' }
  if (!posting.is_open) return { label: 'Closed', tone: 'border-rose-300/25 bg-rose-300/[0.07] text-[var(--accent-rose)]' }
  if (posting.remaining_seats === 0) return { label: 'Full', tone: 'border-amber-300/25 bg-amber-300/[0.07] text-[var(--accent-amber)]' }
  return { label: 'Open', tone: 'border-emerald-300/25 bg-emerald-300/[0.07] text-[var(--accent-emerald)]' }
}

function StudentSavedView() {
  const savedLoader = useCallback(() => workflowApi.getSaved(), [])
  const postingsLoader = useCallback(() => workflowApi.getStudentPostings(), [])
  const saved = useAsyncResource(savedLoader)
  const postings = useAsyncResource(postingsLoader)
  const [selectedPosting, setSelectedPosting] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const unsavedPostings = useMemo(() => {
    const savedIds = new Set((saved.data ?? []).map((item) => item.posting_id))
    return (postings.data ?? []).filter((item) => !savedIds.has(item.id))
  }, [postings.data, saved.data])

  const add = async () => {
    const id = Number(selectedPosting)
    if (!id) return
    setBusyId(id)
    setError(null)
    setNotice(null)
    try {
      await workflowApi.addSaved(id)
      saved.reload()
      setSelectedPosting('')
      setNotice('Posting added to your saved list.')
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Posting could not be saved')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (item: SavedPosting) => {
    setBusyId(item.posting_id)
    setError(null)
    setNotice(null)
    try {
      await workflowApi.removeSaved(item.posting_id)
      saved.setData((current) => (current ?? []).filter((savedItem) => savedItem.posting_id !== item.posting_id))
      setNotice(`${item.title} removed from saved internships.`)
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Saved posting could not be removed')
    } finally {
      setBusyId(null)
    }
  }

  const apply = async (item: SavedPosting) => {
    setBusyId(item.posting_id)
    setError(null)
    setNotice(null)
    try {
      await apiClient.post<Application>('/applications/', {
        role: item.title,
        posting_id: item.posting_id,
        company_id: item.company_id,
        status: 'applied',
        notes: null,
        location: item.location,
        salary: item.salary_min ? Number(item.salary_min) : null,
        link: null,
      })
      setNotice(`Application submitted for ${item.title}.`)
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Application could not be submitted')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-[var(--text-secondary)]">Student workspace</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Saved internships</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Closed, expired, and full postings stay here for reference. Unavailable opportunities cannot be applied to.</p>
      </header>
      <GlassCard className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs text-[var(--text-muted)]">Add an approved posting
          <select value={selectedPosting} onChange={(event) => setSelectedPosting(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#0b111a] px-3 text-sm text-[var(--text-primary)]">
            <option value="">Select a posting</option>
            {unsavedPostings.map((posting) => <option key={posting.id} value={posting.id}>{posting.title} · {posting.company_name}</option>)}
          </select>
        </label>
        <button type="button" disabled={!selectedPosting || busyId !== null || postings.loading} onClick={() => void add()} className="flex h-10 items-center justify-center gap-2 rounded-lg border border-amber-200/20 bg-amber-200/[0.08] px-4 text-sm text-[var(--accent-amber)] disabled:opacity-40"><Bookmark size={15} aria-hidden="true" />Save posting</button>
      </GlassCard>
      {(error || saved.error || postings.error) && <p role="alert" className="text-sm text-[var(--accent-rose)]">{error ?? saved.error ?? postings.error}</p>}
      {notice && <p role="status" className="text-sm text-[var(--accent-emerald)]">{notice}</p>}
      {saved.loading && <p className="text-sm text-[var(--text-muted)]">Loading saved internships…</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        {(saved.data ?? []).map((item) => {
          const state = availability(item)
          return (
            <GlassCard key={item.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="text-lg font-semibold">{item.title}</h3><p className="mt-1 text-sm text-[var(--text-secondary)]">{item.company_name} · {item.location ?? 'Location flexible'}</p></div>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${state.tone}`}>{state.label}</span>
              </div>
              <p className="mt-4 line-clamp-3 text-sm leading-6 text-[var(--text-secondary)]">{item.description}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1">{item.work_mode ?? 'Work mode not listed'}</span>
                <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1">{item.category ?? 'General'}</span>
                {item.deadline && <span className="tabular rounded-full border border-[var(--hairline)] px-2.5 py-1">Deadline {new Date(item.deadline).toLocaleDateString()}</span>}
              </div>
              <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--hairline)] pt-4">
                <button type="button" disabled={busyId === item.posting_id} onClick={() => void remove(item)} className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] px-3 text-xs text-[var(--text-secondary)] disabled:opacity-50"><Trash2 size={14} aria-hidden="true" />Remove</button>
                <button type="button" disabled={!item.can_apply || busyId === item.posting_id} onClick={() => void apply(item)} title={item.can_apply ? 'Apply to this posting' : `Unavailable: ${state.label.toLowerCase()}`} className="h-9 rounded-lg border border-emerald-300/20 bg-emerald-300/[0.07] px-3 text-xs text-[var(--accent-emerald)] disabled:cursor-not-allowed disabled:opacity-40">Apply</button>
                {!item.can_apply && <span className="self-center text-xs text-[var(--text-muted)]">{state.label === 'Open' ? 'No seats remain' : `Applications ${state.label.toLowerCase()}`}</span>}
              </div>
            </GlassCard>
          )
        })}
        {!saved.loading && saved.data?.length === 0 && <GlassCard className="p-8 text-center text-sm text-[var(--text-secondary)] xl:col-span-2">Your saved list is clear. Add an opportunity when you find one worth revisiting.</GlassCard>}
      </div>
    </section>
  )
}

export function SavedView() {
  const { user } = useAuth()
  if (user?.role === 'STUDENT' || !user?.role) return <StudentSavedView />
  return (
    <GlassCard className="max-w-2xl p-6">
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--accent-amber)]">{user?.role === 'EMPLOYER' ? 'Employer workspace' : 'Placement officer'}</p>
      <h2 className="mt-2 text-xl font-semibold">Student saved list</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">Saved internships belong to individual students and are not available to this role.</p>
    </GlassCard>
  )
}
