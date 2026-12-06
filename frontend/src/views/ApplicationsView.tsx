import { useMemo, useState } from 'react'
import { Columns3, LayoutList, Plus } from 'lucide-react'
import type { ApiError } from '../api/client'
import type { Application, ApplicationStatus } from '../api/types'
import { ApplicationModal } from '../components/ApplicationModal'
import { GlassCard, StatusBadge } from '../components/primitives'
import type { StatusTone } from '../components/primitives'
import { useWorkspace } from '../data/WorkspaceContext'

const statuses: ApplicationStatus[] = [
  'saved',
  'applied',
  'assessment',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
]

const allowedTransitions: Record<ApplicationStatus, ApplicationStatus[]> = {
  saved: ['applied', 'withdrawn'],
  applied: ['assessment', 'interview', 'rejected', 'withdrawn'],
  assessment: ['interview', 'offer', 'rejected', 'withdrawn'],
  interview: ['offer', 'rejected', 'withdrawn'],
  offer: ['withdrawn'],
  rejected: [],
  withdrawn: [],
}

type SortOption = 'updated-desc' | 'updated-asc' | 'status' | 'company'

export function ApplicationsView() {
  const {
    applications,
    companies,
    loading,
    error,
    deleteApplication,
    transitionStatus,
  } = useWorkspace()
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table')
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortOption>('updated-desc')
  const [editing, setEditing] = useState<Application | null | undefined>(undefined)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [movingId, setMovingId] = useState<number | null>(null)

  const companyName = (companyId: number | null) =>
    companies.find((company) => company.id === companyId)?.name ?? 'Independent'

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const matches = applications.filter((application) => {
      if (statusFilter !== 'all' && application.status !== statusFilter) return false
      if (!query) return true
      const company = companyName(application.company_id).toLowerCase()
      const location = (application.location ?? '').toLowerCase()
      return application.role.toLowerCase().includes(query)
        || company.includes(query)
        || location.includes(query)
    })

    return [...matches].sort((a, b) => {
      if (sort === 'updated-desc') {
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      }
      if (sort === 'updated-asc') {
        return new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()
      }
      if (sort === 'status') {
        return statuses.indexOf(a.status) - statuses.indexOf(b.status)
      }
      return companyName(a.company_id).localeCompare(companyName(b.company_id))
    })
  }, [applications, companies, search, sort, statusFilter])

  const changeStatus = async (application: Application, nextStatus: ApplicationStatus) => {
    setMutationError(null)
    if (!allowedTransitions[application.status].includes(nextStatus)) {
      setMutationError(`Cannot transition from ${application.status} to ${nextStatus}`)
      return
    }
    setMovingId(application.id)
    try {
      await transitionStatus(application.id, nextStatus)
    } catch (caught) {
      setMutationError((caught as ApiError).detail ?? 'Status could not be changed')
    } finally {
      setMovingId(null)
    }
  }

  const removeApplication = async (application: Application) => {
    setMutationError(null)
    if (!window.confirm(`Delete the ${application.role} application?`)) return
    try {
      await deleteApplication(application.id)
    } catch (caught) {
      setMutationError((caught as ApiError).detail ?? 'Application could not be deleted')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--text-secondary)]">All opportunities</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Applications</h2>
        </div>
        <button type="button" onClick={() => setEditing(null)} className="quiet-transition flex h-10 items-center gap-2 rounded-lg border border-cyan-200/15 bg-cyan-200/[0.08] px-3.5 text-sm font-medium text-[var(--accent-cyan)]">
          <Plus size={16} aria-hidden="true" /> Add application
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <label className="text-xs text-[var(--text-muted)]">
            Search
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Role, company, location"
              className="mt-1 block h-9 w-56 rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>
          <label className="text-xs text-[var(--text-muted)]">
            Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as ApplicationStatus | 'all')} className="mt-1 block h-9 rounded-lg border border-[var(--hairline)] bg-[#111925] px-3 text-sm text-[var(--text-primary)]">
              <option value="all">All statuses</option>
              {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <label className="text-xs text-[var(--text-muted)]">
            Sort
            <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} className="mt-1 block h-9 rounded-lg border border-[var(--hairline)] bg-[#111925] px-3 text-sm text-[var(--text-primary)]">
              <option value="updated-desc">Updated, newest</option>
              <option value="updated-asc">Updated, oldest</option>
              <option value="status">Status</option>
              <option value="company">Company</option>
            </select>
          </label>
        </div>
        <div className="flex rounded-lg border border-[var(--hairline)] p-1">
          <button type="button" onClick={() => setViewMode('table')} aria-label="Table view" className={`grid h-8 w-9 place-items-center rounded-md ${viewMode === 'table' ? 'bg-cyan-100/[0.09] text-[var(--accent-cyan)]' : 'text-[var(--text-muted)]'}`}>
            <LayoutList size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setViewMode('board')} aria-label="Board view" className={`grid h-8 w-9 place-items-center rounded-md ${viewMode === 'board' ? 'bg-cyan-100/[0.09] text-[var(--accent-cyan)]' : 'text-[var(--text-muted)]'}`}>
            <Columns3 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {(mutationError || error) && (
        <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-sm text-[#d5adb5]">
          {mutationError ?? error}
        </p>
      )}
      {loading && <p className="text-sm text-[var(--text-muted)]">Loading applications...</p>}

      {!loading && viewMode === 'table' && (
        <GlassCard className="overflow-hidden">
          <div className="grid grid-cols-[1.25fr_1fr_0.8fr_0.8fr_0.5fr] border-b border-[var(--hairline)] px-5 py-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] max-md:hidden">
            <span>Company</span><span>Role</span><span>Status</span><span>Updated</span><span className="text-right">Actions</span>
          </div>
          {filtered.map((application) => (
            <div key={application.id} className="grid gap-3 border-b border-[var(--hairline)] px-5 py-4 last:border-0 md:grid-cols-[1.25fr_1fr_0.8fr_0.8fr_0.5fr] md:items-center">
              <p className="text-sm font-medium">{companyName(application.company_id)}</p>
              <button type="button" onClick={() => setEditing(application)} className="text-left text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{application.role}</button>
              <StatusBadge status={application.status as StatusTone} />
              <p className="tabular text-sm text-[var(--text-muted)]">{new Date(application.updated_at).toLocaleDateString()}</p>
              <div className="flex justify-start gap-3 md:justify-end">
                <button type="button" onClick={() => setEditing(application)} className="text-xs text-[var(--accent-cyan)]">Edit</button>
                <button type="button" onClick={() => void removeApplication(application)} className="text-xs text-[#c9a1aa]">Delete</button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && <p className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">No applications match this view.</p>}
        </GlassCard>
      )}

      {!loading && viewMode === 'board' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
          {statuses.map((status) => (
            <GlassCard key={status} className="min-h-[240px] p-3">
              <div className="flex items-center justify-between">
                <StatusBadge status={status as StatusTone} />
                <span className="tabular text-xs text-[var(--text-muted)]">
                  {filtered.filter((item) => item.status === status).length}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {filtered.filter((item) => item.status === status).map((application) => (
                  <article key={application.id} className="rounded-xl border border-[var(--hairline)] bg-white/[0.025] p-3">
                    <button type="button" onClick={() => setEditing(application)} className="w-full text-left">
                      <p className="text-sm font-medium">{application.role}</p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{companyName(application.company_id)}</p>
                      {application.location && <p className="mt-1 text-xs text-[var(--text-muted)]">{application.location}</p>}
                    </button>
                    {allowedTransitions[application.status].length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5" aria-label={`Move ${application.role}`}>
                        {allowedTransitions[application.status].map((nextStatus) => (
                          <button
                            type="button"
                            key={nextStatus}
                            disabled={movingId === application.id}
                            onClick={() => void changeStatus(application, nextStatus)}
                            className="quiet-transition rounded-md border border-[var(--hairline)] px-2 py-1 text-[10px] text-[var(--text-secondary)] hover:border-cyan-300/20 hover:text-[var(--accent-cyan)] disabled:opacity-50"
                          >
                            To {nextStatus}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {editing !== undefined && (
        <ApplicationModal application={editing} onClose={() => setEditing(undefined)} />
      )}
    </div>
  )
}
