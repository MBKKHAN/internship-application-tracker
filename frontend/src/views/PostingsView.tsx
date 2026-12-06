import { useCallback, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Search } from 'lucide-react'
import { apiClient, type ApiError } from '../api/client'
import { workflowApi } from '../api/workflows'
import type {
  Application,
  EmployerCompanyProfile,
  Posting,
  PostingInput,
  UserRole,
} from '../api/types'
import { GlassCard } from '../components/primitives'
import { useAsyncResource } from '../data/useAsyncResource'
import { useAuth } from '../auth/AuthContext'

const statusClass: Record<Posting['approval_status'], string> = {
  DRAFT: 'border-[var(--hairline)] bg-white/[0.03] text-[var(--text-secondary)]',
  PENDING: 'border-amber-300/25 bg-amber-300/[0.08] text-[var(--accent-amber)]',
  APPROVED: 'border-emerald-300/25 bg-emerald-300/[0.08] text-[var(--accent-emerald)]',
  REJECTED: 'border-rose-300/25 bg-rose-300/[0.08] text-[var(--accent-rose)]',
  CLOSED: 'border-rose-300/25 bg-rose-300/[0.08] text-[var(--accent-rose)]',
}

function PostingStatusBadge({ status }: { status: Posting['approval_status'] }) {
  return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${statusClass[status]}`}>{status}</span>
}

function StudentPostings() {
  const load = useCallback(() => workflowApi.getStudentPostings(), [])
  const resource = useAsyncResource(load)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [workMode, setWorkMode] = useState('')
  const [location, setLocation] = useState('')
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return (resource.data ?? []).filter((posting) => (
      (!term || `${posting.title} ${posting.company_name} ${posting.description}`.toLowerCase().includes(term))
      && (!category || posting.category?.toLowerCase().includes(category.toLowerCase()))
      && (!workMode || posting.work_mode?.toLowerCase().includes(workMode.toLowerCase()))
      && (!location || posting.location?.toLowerCase().includes(location.toLowerCase()))
    ))
  }, [resource.data, query, category, workMode, location])

  const savePosting = async (posting: Posting) => {
    setBusyId(posting.id)
    setMutationError(null)
    setNotice(null)
    try {
      await workflowApi.addSaved(posting.id)
      setNotice(`${posting.title} added to saved internships.`)
    } catch (caught) {
      setMutationError((caught as ApiError).detail ?? 'Posting could not be saved')
    } finally {
      setBusyId(null)
    }
  }

  const apply = async (posting: Posting) => {
    setBusyId(posting.id)
    setMutationError(null)
    setNotice(null)
    try {
      await apiClient.post<Application>('/applications/', {
        role: posting.title,
        posting_id: posting.id,
        company_id: posting.company_id,
        status: 'applied',
        notes: null,
        location: posting.location,
        salary: posting.salary_min ? Number(posting.salary_min) : null,
        link: null,
      })
      setNotice(`Application submitted for ${posting.title}.`)
    } catch (caught) {
      setMutationError((caught as ApiError).detail ?? 'Application could not be submitted')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-[var(--text-secondary)]">Student opportunities</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Approved postings</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Only approved and open postings appear here. Availability is rechecked when you apply.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="relative text-xs text-[var(--text-muted)]">Search
          <Search size={14} className="absolute left-3 top-[34px] text-[var(--text-muted)]" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, company, details" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#0b111a] pl-9 pr-3 text-sm text-[var(--text-primary)]" />
        </label>
        <label className="text-xs text-[var(--text-muted)]">Category
          <input value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Any category" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#0b111a] px-3 text-sm text-[var(--text-primary)]" />
        </label>
        <label className="text-xs text-[var(--text-muted)]">Work mode
          <input value={workMode} onChange={(event) => setWorkMode(event.target.value)} placeholder="Remote, hybrid…" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#0b111a] px-3 text-sm text-[var(--text-primary)]" />
        </label>
        <label className="text-xs text-[var(--text-muted)]">Location
          <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Any location" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#0b111a] px-3 text-sm text-[var(--text-primary)]" />
        </label>
      </div>
      {resource.loading && <p className="text-sm text-[var(--text-muted)]">Loading approved postings…</p>}
      {(resource.error || mutationError) && <p role="alert" className="text-sm text-[var(--accent-rose)]">{mutationError ?? resource.error}</p>}
      {notice && <p role="status" className="text-sm text-[var(--accent-emerald)]">{notice}</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        {filtered.map((posting) => (
          <GlassCard key={posting.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">{posting.title}</h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{posting.company_name} · {posting.location ?? 'Location flexible'}</p>
              </div>
              <PostingStatusBadge status={posting.approval_status} />
            </div>
            <p className="mt-4 line-clamp-3 text-sm leading-6 text-[var(--text-secondary)]">{posting.description}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1">{posting.work_mode ?? 'Work mode not listed'}</span>
              <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1">{posting.category ?? 'General'}</span>
              <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1 tabular">{posting.remaining_seats} seats remaining</span>
              {posting.deadline && <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1 tabular">Closes {new Date(posting.deadline).toLocaleDateString()}</span>}
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--hairline)] pt-4">
              <button type="button" disabled={busyId === posting.id} onClick={() => void savePosting(posting)} className="h-9 rounded-lg border border-[var(--hairline-strong)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-50">Save posting</button>
              <button type="button" disabled={!posting.can_apply || busyId === posting.id} onClick={() => void apply(posting)} title={posting.can_apply ? 'Apply to this posting' : 'No seats are currently available'} className="h-9 rounded-lg border border-emerald-300/20 bg-emerald-300/[0.07] px-3 text-xs text-[var(--accent-emerald)] disabled:cursor-not-allowed disabled:opacity-40">Apply</button>
            </div>
          </GlassCard>
        ))}
        {!resource.loading && filtered.length === 0 && <GlassCard className="p-8 text-center text-sm text-[var(--text-secondary)] xl:col-span-2">No approved open postings match these filters.</GlassCard>}
      </div>
    </section>
  )
}

function PostingEditor({
  initial,
  companies,
  onCancel,
  onSave,
}: {
  initial: Posting | null
  companies: EmployerCompanyProfile[]
  onCancel: () => void
  onSave: (payload: PostingInput) => Promise<void>
}) {
  const [companyId, setCompanyId] = useState(initial?.company_id ?? companies[0]?.id ?? 0)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [seats, setSeats] = useState(initial?.total_seats ?? 1)
  const [deadline, setDeadline] = useState(initial?.deadline ? new Date(initial.deadline).toISOString().slice(0, 16) : '')
  const [workMode, setWorkMode] = useState(initial?.work_mode ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [requirements, setRequirements] = useState(initial?.requirements_json.join(', ') ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSave({
        company_id: companyId,
        title: title.trim(),
        description: description.trim(),
        requirements_json: requirements.split(',').map((item) => item.trim()).filter(Boolean),
        location: location.trim() || null,
        salary_min: null,
        salary_max: null,
        total_seats: seats,
        deadline: deadline ? new Date(deadline).toISOString() : null,
        work_mode: workMode.trim() || null,
        category: category.trim() || null,
      })
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Posting could not be saved')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-[var(--hairline)] bg-[#0b111a] p-4">
      {!initial && (
        <label className="block text-sm text-[var(--text-secondary)]">Company
          <select required value={companyId} onChange={(event) => setCompanyId(Number(event.target.value))} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3">
            {companies.map((company) => <option key={company.id} value={company.id}>{company.company_name}</option>)}
          </select>
        </label>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm text-[var(--text-secondary)]">Role title
          <input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Total seats
          <input required type="number" min={1} value={seats} onChange={(event) => setSeats(Number(event.target.value))} className="tabular mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Deadline
          <input type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Work mode
          <input maxLength={60} value={workMode} onChange={(event) => setWorkMode(event.target.value)} placeholder="Remote / Hybrid / On-site" className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Category
          <input maxLength={120} value={category} onChange={(event) => setCategory(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Location
          <input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Description
          <textarea required rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3 py-2" />
        </label>
        <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Requirements (comma separated)
          <input value={requirements} onChange={(event) => setRequirements(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-[#090d14] px-3" />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-[var(--accent-rose)]">{error}</p>}
      <div className="flex gap-2">
        <button disabled={saving || (!initial && companies.length === 0)} className="h-10 rounded-lg border border-amber-200/20 bg-amber-200/[0.08] px-4 text-sm text-[var(--accent-amber)] disabled:opacity-50">{saving ? 'Saving…' : initial ? 'Save changes' : 'Submit for approval'}</button>
        <button type="button" onClick={onCancel} className="h-10 rounded-lg border border-[var(--hairline)] px-4 text-sm text-[var(--text-secondary)]">Cancel</button>
      </div>
    </form>
  )
}

function EmployerPostings() {
  const load = useCallback(() => workflowApi.getEmployerPostings(), [])
  const companyLoad = useCallback(() => workflowApi.getCompanies(), [])
  const postings = useAsyncResource(load)
  const companies = useAsyncResource(companyLoad)
  const [editing, setEditing] = useState<Posting | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const save = async (payload: PostingInput) => {
    if (editing) {
      await workflowApi.updatePosting(editing.id, {
        title: payload.title,
        description: payload.description,
        requirements_json: payload.requirements_json,
        location: payload.location,
        total_seats: payload.total_seats,
        deadline: payload.deadline,
        work_mode: payload.work_mode,
        category: payload.category,
      })
    } else {
      await workflowApi.createPosting(payload)
    }
    setEditing(undefined)
    postings.reload()
  }

  const toggleOpen = async (posting: Posting) => {
    setBusyId(posting.id)
    setError(null)
    try {
      await workflowApi.setPostingOpen(posting.id, !posting.is_open)
      postings.reload()
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Posting availability could not be changed')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--text-secondary)]">Employer workspace</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Internship postings</h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">Edits to approved postings return them to review.</p>
        </div>
        {editing === undefined && <button type="button" onClick={() => { setError(null); setEditing(null) }} className="flex h-10 items-center gap-2 rounded-lg border border-amber-200/20 bg-amber-200/[0.08] px-3.5 text-sm text-[var(--accent-amber)]"><Plus size={16} aria-hidden="true" />New posting</button>}
      </header>
      {(error || postings.error || companies.error) && <p role="alert" className="text-sm text-[var(--accent-rose)]">{error ?? postings.error ?? companies.error}</p>}
      {editing !== undefined && (
        <GlassCard className="p-4 md:p-5">
          {!companies.loading && companies.data && <PostingEditor initial={editing} companies={companies.data} onCancel={() => setEditing(undefined)} onSave={save} />}
          {companies.loading && <p className="text-sm text-[var(--text-muted)]">Loading company profiles…</p>}
          {companies.data?.length === 0 && <p className="text-sm text-[var(--text-secondary)]">Create a company profile before submitting a posting.</p>}
        </GlassCard>
      )}
      {postings.loading && <p className="text-sm text-[var(--text-muted)]">Loading employer postings…</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        {(postings.data ?? []).map((posting) => (
          <GlassCard key={posting.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-lg font-semibold">{posting.title}</h3><p className="mt-1 text-sm text-[var(--text-secondary)]">{posting.company_name} · {posting.category ?? 'General'}</p></div>
              <PostingStatusBadge status={posting.approval_status} />
            </div>
            <p className="mt-4 line-clamp-2 text-sm leading-6 text-[var(--text-secondary)]">{posting.description}</p>
            <p className="tabular mt-3 text-xs text-[var(--text-muted)]">{posting.total_seats} seats · {posting.work_mode ?? 'Work mode not set'} · {posting.deadline ? new Date(posting.deadline).toLocaleDateString() : 'No deadline'}</p>
            {posting.approval_status === 'REJECTED' && <p className="mt-3 text-xs text-[var(--accent-rose)]">Review feedback is available in your company/posting review record.</p>}
            <div className="mt-4 flex gap-2 border-t border-[var(--hairline)] pt-4">
              <button type="button" onClick={() => { setError(null); setEditing(posting) }} className="h-9 rounded-lg border border-[var(--hairline-strong)] px-3 text-xs text-[var(--text-primary)]">Edit</button>
              {posting.approval_status === 'APPROVED' && <button type="button" disabled={busyId === posting.id} onClick={() => void toggleOpen(posting)} className={`h-9 rounded-lg border px-3 text-xs disabled:opacity-50 ${posting.is_open ? 'border-rose-300/20 text-[var(--accent-rose)]' : 'border-emerald-300/20 text-[var(--accent-emerald)]'}`}>{posting.is_open ? 'Close posting' : 'Open posting'}</button>}
              <span className="ml-auto self-center text-[11px] text-[var(--text-muted)]">{posting.is_open ? 'Open' : 'Closed'}</span>
            </div>
          </GlassCard>
        ))}
        {!postings.loading && postings.data?.length === 0 && <GlassCard className="p-8 text-center text-sm text-[var(--text-secondary)] xl:col-span-2">No postings yet. Create a posting to submit it for review.</GlassCard>}
      </div>
    </section>
  )
}

export function PostingsView() {
  const { user } = useAuth()
  const role: UserRole | undefined = user?.role
  if (role === 'STUDENT' || !role) return <StudentPostings />
  if (role === 'EMPLOYER') return <EmployerPostings />
  return (
    <GlassCard className="max-w-2xl p-6">
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--accent-amber)]">Placement officer</p>
      <h2 className="mt-2 text-xl font-semibold">Posting review queue</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">Posting publication controls are restricted to employers. Officer review actions are available through the approval workflow.</p>
    </GlassCard>
  )
}
