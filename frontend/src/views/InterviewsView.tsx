import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarClock, RefreshCw, XCircle } from 'lucide-react'
import type { ApiError } from '../api/client'
import { workflowApi } from '../api/workflows'
import type { Interview, InterviewInput, UserRole } from '../api/types'
import { GlassCard } from '../components/primitives'
import { useAsyncResource } from '../data/useAsyncResource'
import { useWorkspace } from '../data/WorkspaceContext'
import { useAuth } from '../auth/AuthContext'

function localDateTime(value?: string): string {
  const date = value ? new Date(value) : new Date(Date.now() + 60 * 60 * 1000)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function InterviewStatus({ status }: { status: Interview['status'] }) {
  const className = status === 'SCHEDULED'
    ? 'border-emerald-300/25 bg-emerald-300/[0.08] text-[var(--accent-emerald)]'
    : 'border-rose-300/25 bg-rose-300/[0.07] text-[var(--accent-rose)]'
  return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${className}`}>{status}</span>
}

function InterviewsWorkspace({ role }: { role: 'STUDENT' | 'EMPLOYER' }) {
  const { applications } = useWorkspace()
  const student = role === 'STUDENT'
  const [applicationId, setApplicationId] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [rescheduling, setRescheduling] = useState<Interview | null>(null)
  const [scheduledAt, setScheduledAt] = useState(localDateTime())
  const [modeOrLink, setModeOrLink] = useState('')
  const [meetingNotes, setMeetingNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (student && !applicationId && applications.length > 0) {
      setApplicationId(String(applications[0].id))
    }
  }, [student, applicationId, applications])

  const id = Number(applicationId) || null
  const load = useCallback(
    () => id ? workflowApi.getInterviews(id) : Promise.resolve([]),
    [id],
  )
  const resource = useAsyncResource(load)
  const application = useMemo(
    () => applications.find((item) => item.id === id) ?? null,
    [applications, id],
  )

  const startNew = () => {
    setRescheduling(null)
    setScheduledAt(localDateTime())
    setModeOrLink('')
    setMeetingNotes('')
    setMutationError(null)
    setNotice(null)
    setEditorOpen(true)
  }

  const startReschedule = (item: Interview) => {
    setRescheduling(item)
    setScheduledAt(localDateTime(item.scheduled_at))
    setModeOrLink(item.mode_or_link ?? '')
    setMeetingNotes(item.meeting_notes ?? '')
    setMutationError(null)
    setNotice(null)
    setEditorOpen(true)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!id) return
    setBusy(true)
    setMutationError(null)
    setNotice(null)
    const payload: InterviewInput = {
      scheduled_at: new Date(scheduledAt).toISOString(),
      mode_or_link: modeOrLink.trim(),
      meeting_notes: meetingNotes.trim() || null,
    }
    try {
      if (rescheduling) await workflowApi.rescheduleInterview(rescheduling.id, payload)
      else await workflowApi.createInterview(id, payload)
      resource.reload()
      setEditorOpen(false)
      setNotice(rescheduling ? 'Interview rescheduled. The previous appointment remains in history.' : 'Interview scheduled.')
    } catch (caught) {
      setMutationError((caught as ApiError).detail ?? 'Interview could not be saved')
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (item: Interview) => {
    setBusy(true)
    setMutationError(null)
    setNotice(null)
    try {
      await workflowApi.cancelInterview(item.id)
      resource.reload()
      setNotice('Interview cancelled. Its record remains in history.')
    } catch (caught) {
      setMutationError((caught as ApiError).detail ?? 'Interview could not be cancelled')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-[var(--text-secondary)]">{student ? 'Student workspace' : 'Employer workspace'}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Interview schedule</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Rescheduled and cancelled appointments remain visible as an audit trail.</p>
      </header>
      <GlassCard className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        {student ? (
          <label className="flex-1 text-xs text-[var(--text-muted)]">Application
            <select value={applicationId} onChange={(event) => setApplicationId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#0b111a] px-3 text-sm text-[var(--text-primary)]">
              <option value="">Select an application</option>
              {applications.map((item) => <option key={item.id} value={item.id}>{item.role} · #{item.id}</option>)}
            </select>
          </label>
        ) : (
          <label className="flex-1 text-xs text-[var(--text-muted)]">Application ID
            <input type="number" min={1} value={applicationId} onChange={(event) => setApplicationId(event.target.value)} placeholder="Enter an application ID" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#0b111a] px-3 text-sm text-[var(--text-primary)]" />
          </label>
        )}
        {role === 'EMPLOYER' && id && <button type="button" onClick={startNew} className="flex h-10 items-center justify-center gap-2 rounded-lg border border-amber-200/20 bg-amber-200/[0.08] px-4 text-sm text-[var(--accent-amber)]"><CalendarClock size={15} aria-hidden="true" />Schedule interview</button>}
      </GlassCard>
      {student && applications.length === 0 && <p className="text-sm text-[var(--text-muted)]">No applications are available to review.</p>}
      {application && <p className="text-xs text-[var(--text-muted)]">Application #{application.id} · {application.role}</p>}
      {(resource.error || mutationError) && <p role="alert" className="text-sm text-[var(--accent-rose)]">{mutationError ?? resource.error}</p>}
      {notice && <p role="status" className="text-sm text-[var(--accent-emerald)]">{notice}</p>}
      {resource.loading && id && <p className="text-sm text-[var(--text-muted)]">Loading interview history…</p>}

      {editorOpen && id && (
        <GlassCard className="p-4 md:p-5">
          <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2"><h3 className="font-semibold">{rescheduling ? 'Reschedule interview' : 'Schedule interview'}</h3><p className="mt-1 text-xs text-[var(--text-muted)]">The existing interview will be preserved as cancelled when rescheduled.</p></div>
            <label className="text-sm text-[var(--text-secondary)]">Date and time
              <input required type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
            </label>
            <label className="text-sm text-[var(--text-secondary)]">Mode or meeting link
              <input required maxLength={1000} value={modeOrLink} onChange={(event) => setModeOrLink(event.target.value)} placeholder="Video link or meeting location" className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
            </label>
            <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Meeting notes
              <textarea rows={3} value={meetingNotes} onChange={(event) => setMeetingNotes(event.target.value)} className="mt-2 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3 py-2" />
            </label>
            {mutationError && <p role="alert" className="text-sm text-[var(--accent-rose)] md:col-span-2">{mutationError}</p>}
            <div className="flex gap-2 md:col-span-2">
              <button disabled={busy} className="h-10 rounded-lg border border-amber-200/20 bg-amber-200/[0.08] px-4 text-sm text-[var(--accent-amber)] disabled:opacity-50">{busy ? 'Saving…' : rescheduling ? 'Confirm reschedule' : 'Confirm schedule'}</button>
              <button type="button" onClick={() => setEditorOpen(false)} className="h-10 rounded-lg border border-[var(--hairline)] px-4 text-sm text-[var(--text-secondary)]">Close</button>
            </div>
          </form>
        </GlassCard>
      )}

      <div className="space-y-3">
        {(resource.data ?? []).map((item) => (
          <GlassCard key={item.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="tabular text-sm font-medium">{new Date(item.scheduled_at).toLocaleString()}</p><p className="mt-1 break-all text-sm text-[var(--text-secondary)]">{item.mode_or_link ?? 'Meeting details not set'}</p></div>
              <InterviewStatus status={item.status} />
            </div>
            {item.meeting_notes && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[var(--text-secondary)]">{item.meeting_notes}</p>}
            {!student && item.status === 'SCHEDULED' && (
              <div className="mt-4 flex gap-2 border-t border-[var(--hairline)] pt-4">
                <button type="button" disabled={busy} onClick={() => startReschedule(item)} className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-50"><RefreshCw size={13} aria-hidden="true" />Reschedule</button>
                <button type="button" disabled={busy} onClick={() => void cancel(item)} className="flex h-9 items-center gap-1.5 rounded-lg border border-rose-300/20 px-3 text-xs text-[var(--accent-rose)] disabled:opacity-50"><XCircle size={13} aria-hidden="true" />Cancel</button>
              </div>
            )}
          </GlassCard>
        ))}
        {!resource.loading && id && resource.data?.length === 0 && <GlassCard className="p-7 text-center text-sm text-[var(--text-secondary)]">No interviews are scheduled for this application.</GlassCard>}
      </div>
    </section>
  )
}

export function InterviewsView() {
  const { user } = useAuth()
  const role: UserRole | undefined = user?.role
  if (role === 'STUDENT' || !role) return <InterviewsWorkspace role="STUDENT" />
  if (role === 'EMPLOYER') return <InterviewsWorkspace role="EMPLOYER" />
  return (
    <GlassCard className="max-w-2xl p-6">
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--accent-amber)]">Placement officer</p>
      <h2 className="mt-2 text-xl font-semibold">Interview history</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">Interview records are visible to the student and the employer that owns the associated posting.</p>
    </GlassCard>
  )
}
