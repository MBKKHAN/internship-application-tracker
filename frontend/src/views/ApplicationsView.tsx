import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { BadgeCheck, CalendarClock, ChevronDown, ChevronUp, Columns3, LayoutList, LockKeyhole, Plus, X } from 'lucide-react'
import type { ApiError } from '../api/client'
import type { Application, ApplicationStatus } from '../api/types'
import { useAuth } from '../auth/AuthContext'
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

const TERMINAL_STATUSES: ApplicationStatus[] = ['offer', 'rejected', 'withdrawn']
const OPEN_STATUSES: ApplicationStatus[] = ['applied', 'assessment', 'interview']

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

type CandidateSnapshot = {
  full_name?: unknown
  name?: unknown
  email?: unknown
  student_number?: unknown
  university_id?: unknown
  department?: unknown
  major?: unknown
  graduation_year?: unknown
  skills?: unknown
  cv_summary?: unknown
  cv_content?: unknown
  portfolio_url?: unknown
}

function EmployerApplicationCard({
  application,
  companyName,
  moving,
  onStatusChange,
  onSchedule,
}: {
  application: Application
  companyName: string
  moving: boolean
  onStatusChange: (application: Application, status: ApplicationStatus, feedback: string, rejectionReason: string) => Promise<boolean>
  onSchedule: (applicationId: number) => void
}) {
  const rawSnapshot = application.cv_snapshot_json
  let snapshot: CandidateSnapshot = {}
  if (typeof rawSnapshot === 'string') {
    try {
      const parsed = JSON.parse(rawSnapshot)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        snapshot = parsed as CandidateSnapshot
      }
    } catch {
      snapshot = {}
    }
  } else if (rawSnapshot && typeof rawSnapshot === 'object') {
    snapshot = rawSnapshot as CandidateSnapshot
  }
  const skills = Array.isArray(snapshot.skills)
    ? snapshot.skills.filter((skill): skill is string => typeof skill === 'string')
    : []
  const name = typeof snapshot.full_name === 'string'
    ? snapshot.full_name
    : typeof snapshot.name === 'string' ? snapshot.name : `Student #${application.student_id ?? application.user_id}`
  const email = typeof snapshot.email === 'string' ? snapshot.email : 'Email unavailable'
  const universityId = typeof snapshot.student_number === 'string'
    ? snapshot.student_number
    : typeof snapshot.university_id === 'string' ? snapshot.university_id : 'Not provided'
  const department = typeof snapshot.department === 'string'
    ? snapshot.department
    : typeof snapshot.major === 'string' ? snapshot.major : 'Not provided'
  const graduationYear = snapshot.graduation_year == null ? 'Not provided' : String(snapshot.graduation_year)
  const cvSummary = typeof snapshot.cv_summary === 'string'
    ? snapshot.cv_summary
    : 'CV summary unavailable'
  const portfolioUrl = typeof snapshot.portfolio_url === 'string'
    ? snapshot.portfolio_url
    : null
  const [expanded, setExpanded] = useState(false)
  const [resumeViewerOpen, setResumeViewerOpen] = useState(false)
  const [resumeViewerTab, setResumeViewerTab] = useState<'pdf' | 'sheet'>('sheet')
  const [feedback, setFeedback] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<ApplicationStatus>(application.status)
  const [statusConfirmation, setStatusConfirmation] = useState('')

  useEffect(() => {
    setSelectedStatus(application.status)
  }, [application.status])

  useEffect(() => {
    if (!resumeViewerOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setResumeViewerOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [resumeViewerOpen])

  const saveStatus = async () => {
    setStatusConfirmation('')
    const updated = await onStatusChange(application, selectedStatus, feedback, rejectionReason)
    if (updated) setStatusConfirmation('Status updated')
  }

  const statusLabel = (status: ApplicationStatus) =>
    status.charAt(0).toUpperCase() + status.slice(1)
  const statusOptions = application.status === 'withdrawn'
    ? ['withdrawn' as ApplicationStatus]
    : [
      application.status,
      ...allowedTransitions[application.status].filter((status) => status !== 'withdrawn'),
    ].filter((status, index, options) => (
      status !== 'saved'
      && options.indexOf(status) === index
    ))
  const statusHasChanged = selectedStatus !== application.status
  const statusSaveDisabled =
    moving
    || application.status === 'withdrawn'
    || (!statusHasChanged && !feedback.trim() && !rejectionReason.trim())
  const isTerminal = TERMINAL_STATUSES.includes(application.status)
  const hasPdfResume = application.link?.startsWith('data:application/pdf') ?? false
  const downloadFilename = `${name.replace(/[^a-z0-9_-]+/gi, '-')}-CV.pdf`
  const pipelineStages: ApplicationStatus[] = ['applied', 'assessment', 'interview', 'offer']
  const activeStageIndex = application.status === 'saved'
    ? -1
    : pipelineStages.indexOf(application.status)
  const terminalStatus = application.status === 'offer'
    ? 'Offer extended'
    : application.status === 'rejected'
      ? 'Rejected'
      : application.status === 'withdrawn'
        ? 'Withdrawn'
        : null

  return (
    <GlassCard className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-mono-code tabular text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">Application #{application.id}</p>
            <h3 className="text-base font-semibold">{name}</h3>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-xs text-[var(--text-secondary)]">{email}</p>
            <span className="rounded-full border border-[var(--hairline)] bg-[var(--bg-slate)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
              {application.role} · {companyName}
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Applied {new Date(application.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => {
            setResumeViewerTab(hasPdfResume ? 'pdf' : 'sheet')
            setResumeViewerOpen(true)
          }} className="rounded-lg border border-emerald-800/20 bg-emerald-800/[0.07] px-3 py-1.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
            View Resume / CV
          </button>
          <StatusBadge status={application.status as StatusTone} />
        </div>
      </div>
      <div className="mt-3 rounded-xl border border-[var(--hairline)] bg-[#fcfbf8] p-3" aria-label="Application pipeline stage">
        <div className="grid grid-cols-4 gap-2">
          {pipelineStages.map((stage, index) => {
            const completed = !isTerminal && activeStageIndex > index
            const active = !isTerminal && activeStageIndex === index
            return (
              <div key={stage} className="min-w-0">
                <div className={`h-1.5 rounded-full quiet-transition ${
                  completed
                    ? 'bg-[#39734f]'
                    : active
                      ? 'bg-[#9a6b26]'
                      : 'bg-[#e4dfd5]'
                }`} />
                <p className={`mt-2 truncate text-[10px] font-medium ${
                  active
                    ? 'text-[#855818]'
                    : completed
                      ? 'text-[#39734f]'
                      : 'text-[var(--text-muted)]'
                }`}>
                  {statusLabel(stage)}
                </p>
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {skills.length > 0
            ? skills.slice(0, 3).map((skill, index) => (
              <span key={`${skill}-${index}`} className="rounded-full border border-[var(--hairline)] bg-white/70 px-2.5 py-1 text-[10px] text-[var(--text-secondary)]">{skill}</span>
            ))
            : <span className="text-xs text-[var(--text-muted)]">No skills provided</span>}
          {skills.length > 3 && (
            <span className="rounded-full border border-[var(--hairline)] bg-[var(--bg-slate)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-muted)]">
              +{skills.length - 3} more
            </span>
          )}
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--accent-amber)] hover:underline"
        >
          {expanded ? 'Hide details' : 'View candidate details'}
          {expanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
        </button>
      </div>
      {expanded && (
        <div className="mt-4 rounded-xl border border-[var(--hairline)] bg-white/45 p-4">
          <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <p><span className="text-[var(--text-muted)]">University ID:</span> <span className="text-[var(--text-secondary)]">{universityId}</span></p>
            <p><span className="text-[var(--text-muted)]">Department:</span> <span className="text-[var(--text-secondary)]">{department}</span></p>
            <p><span className="text-[var(--text-muted)]">Graduation year:</span> <span className="text-[var(--text-secondary)]">{graduationYear}</span></p>
            <p><span className="text-[var(--text-muted)]">Location:</span> <span className="text-[var(--text-secondary)]">{application.location ?? 'Not specified'}</span></p>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">Full skills list</p>
            {skills.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.map((skill, index) => (
                  <span key={`${skill}-${index}`} className="rounded-full border border-[var(--hairline)] bg-white/70 px-2.5 py-1 text-[10px] text-[var(--text-secondary)]">{skill}</span>
                ))}
              </div>
            ) : <p className="mt-1 text-sm text-[var(--text-secondary)]">Not provided</p>}
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">CV summary</p>
            <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">{cvSummary}</p>
          </div>
          {portfolioUrl && (
            <a
              href={portfolioUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-sm text-[var(--accent-amber)] underline underline-offset-4"
            >
              LinkedIn / Portfolio
            </a>
          )}
          {application.notes?.trim() && (
            <div className="mt-4 rounded-lg border border-[var(--hairline)] bg-white/60 p-3">
              <p className="text-xs font-medium text-[var(--text-muted)]">Cover note / attachment</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[var(--text-secondary)]">{application.notes}</p>
            </div>
          )}
        </div>
      )}
      {isTerminal ? (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--hairline-strong)] bg-[var(--bg-slate)] px-3 py-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--accent-emerald)]">
              {application.status === 'offer'
                ? <BadgeCheck size={17} aria-hidden="true" />
                : <LockKeyhole size={15} aria-hidden="true" />}
          </span>
          <p className="text-xs font-semibold text-[var(--text-primary)]">Application closed — {terminalStatus}</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 border-t border-[var(--hairline)] pt-4 md:grid-cols-2">
          <label className="text-xs text-[var(--text-muted)]">
            Status
            <select
              value={selectedStatus}
              disabled={moving}
              onChange={(event) => {
                setStatusConfirmation('')
                setSelectedStatus(event.target.value as ApplicationStatus)
              }}
              className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]"
            >
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--text-muted)]">
            Feedback
            <input value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Optional feedback" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]" />
          </label>
          {selectedStatus === 'rejected' && (
            <label className="text-xs text-[var(--text-muted)] md:col-span-2">
              Rejection reason
              <input value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} placeholder="Optional rejection reason" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]" />
            </label>
          )}
          <div className="flex items-center gap-3 md:col-span-2">
            <button
              type="button"
              disabled={statusSaveDisabled}
              onClick={() => void saveStatus()}
              className="quiet-transition h-10 rounded-lg border border-amber-800/20 bg-amber-800/[0.06] px-4 text-sm font-medium text-[var(--accent-amber)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {moving ? 'Updating...' : 'Update status'}
            </button>
            {statusConfirmation && (
              <p role="status" className="text-sm font-medium text-[var(--accent-emerald)]">
                {statusConfirmation}
              </p>
            )}
          </div>
          <button type="button" onClick={() => onSchedule(application.id)} className="quiet-transition flex h-10 items-center justify-center gap-2 rounded-lg border border-amber-800/20 bg-amber-800/[0.06] px-3 text-sm text-[var(--accent-amber)] md:col-start-2">
            <CalendarClock size={15} aria-hidden="true" />Schedule interview
          </button>
        </div>
      )}
      {resumeViewerOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`resume-viewer-title-${application.id}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) setResumeViewerOpen(false)
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--hairline)] bg-white text-slate-900 shadow-2xl">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-100 p-4 md:px-6">
              <div>
                <h2 id={`resume-viewer-title-${application.id}`} className="text-base font-bold text-slate-900">CANDIDATE DOCUMENT — Resume / CV</h2>
                <p className="mt-1 text-sm text-slate-600">{name}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hasPdfResume && (
                  <>
                    <button type="button" onClick={() => setResumeViewerTab('pdf')} aria-pressed={resumeViewerTab === 'pdf'} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${resumeViewerTab === 'pdf' ? 'border-emerald-800 bg-emerald-800 text-white' : 'border-slate-300 bg-white text-slate-700'}`}>PDF</button>
                    <button type="button" onClick={() => setResumeViewerTab('sheet')} aria-pressed={resumeViewerTab === 'sheet'} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${resumeViewerTab === 'sheet' ? 'border-emerald-800 bg-emerald-800 text-white' : 'border-slate-300 bg-white text-slate-700'}`}>Frozen CV Sheet</button>
                  </>
                )}
                {hasPdfResume && application.link ? (
                  <a href={application.link} download={downloadFilename} className="rounded-lg border border-emerald-800 bg-emerald-800 px-3 py-2 text-xs font-semibold text-white">
                    Download PDF
                  </a>
                ) : (
                  <button type="button" onClick={() => window.print()} className="rounded-lg border border-emerald-800 bg-emerald-800 px-3 py-2 text-xs font-semibold text-white">
                    Download PDF
                  </button>
                )}
                <button type="button" aria-label="Close resume viewer" onClick={() => setResumeViewerOpen(false)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <X size={17} aria-hidden="true" />
                  Close
                </button>
              </div>
            </header>
            <div className="flex-1 overflow-y-auto p-4 md:p-6">
              {hasPdfResume && resumeViewerTab === 'pdf' && application.link && (
                <iframe src={application.link} title="Candidate Resume" className="h-[65vh] w-full rounded-xl border border-[var(--hairline)] bg-white" />
              )}
              {(!hasPdfResume || resumeViewerTab === 'sheet') && (
                <article className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 text-slate-800 shadow-sm md:p-9">
                  <header className="border-b-2 border-emerald-800 pb-5">
                    <h3 className="text-3xl font-bold tracking-tight text-slate-950">{name}</h3>
                    <p className="mt-1 text-sm text-slate-600">{email}</p>
                    <div className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                      <p><span className="font-semibold text-slate-700">University ID:</span> <span className="text-slate-600">{universityId}</span></p>
                      <p><span className="font-semibold text-slate-700">Department:</span> <span className="text-slate-600">{department}</span></p>
                      <p><span className="font-semibold text-slate-700">Graduation Year:</span> <span className="text-slate-600">{graduationYear}</span></p>
                      {portfolioUrl && <p><a href={portfolioUrl} target="_blank" rel="noreferrer" className="font-semibold text-emerald-800 underline underline-offset-4">LinkedIn / Portfolio</a></p>}
                    </div>
                  </header>
                  <section className="mt-5">
                    <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-900">Professional Summary</h4>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{cvSummary}</p>
                  </section>
                  <section className="mt-5">
                    <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-900">Technical & Core Skills</h4>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {skills.length > 0
                        ? skills.map((skill, index) => <span key={`${skill}-${index}`} className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">{skill}</span>)
                        : <span className="text-sm text-slate-500">No skills provided</span>}
                    </div>
                  </section>
                  {application.notes?.trim() && (
                    <section className="mt-5 border-t border-slate-200 pt-4">
                      <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-900">Application Note / Cover Message</h4>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{application.notes}</p>
                    </section>
                  )}
                </article>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </GlassCard>
  )
}

export function ApplicationsView({ onNavigateToInterviews }: { onNavigateToInterviews?: (applicationId: number) => void } = {}) {
  const { user } = useAuth()
  const employerMode = user?.role === 'EMPLOYER'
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
  const [companyFilter, setCompanyFilter] = useState('all')
  const [employerQueue, setEmployerQueue] = useState<'open' | 'closed' | 'all'>('all')
  const [editing, setEditing] = useState<Application | null | undefined>(undefined)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [movingId, setMovingId] = useState<number | null>(null)

  const companyName = (companyId: number | null) =>
    companies.find((company) => company.id === companyId)?.name ?? 'Independent'

  const ownedCompanies = useMemo(() => {
    const companyIds = [...new Set(applications
      .map((application) => application.company_id)
      .filter((companyId): companyId is number => companyId !== null))]
    return companyIds
      .map((id) => ({
        id,
        name: companyName(id),
        applicantCount: applications.filter((application) => application.company_id === id).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [applications, companies])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const matches = applications.filter((application) => {
      if (statusFilter !== 'all' && application.status !== statusFilter) return false
      if (employerMode && companyFilter !== 'all' && String(application.company_id) !== companyFilter) return false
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
  }, [applications, companies, companyFilter, employerMode, search, sort, statusFilter])

  const openApplications = useMemo(
    () => filtered.filter((application) => OPEN_STATUSES.includes(application.status)),
    [filtered],
  )
  const closedApplications = useMemo(
    () => filtered.filter((application) => TERMINAL_STATUSES.includes(application.status)),
    [filtered],
  )

  const groupApplicationsByCompany = (items: Application[]) => {
    const groups = new Map<string, { id: string; name: string; applications: Application[] }>()
    for (const application of items) {
      const id = application.company_id === null ? 'independent' : String(application.company_id)
      const name = companyName(application.company_id)
      const group = groups.get(id) ?? { id, name, applications: [] }
      group.applications.push(application)
      groups.set(id, group)
    }
    return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  const openCompanyGroups = useMemo(
    () => groupApplicationsByCompany(openApplications),
    [openApplications, companies],
  )
  const closedCompanyGroups = useMemo(
    () => groupApplicationsByCompany(closedApplications),
    [closedApplications, companies],
  )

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

  const changeEmployerStatus = async (
    application: Application,
    nextStatus: ApplicationStatus,
    feedback: string,
    rejectionReason: string,
  ) => {
    setMutationError(null)
    if (application.status === nextStatus) return false
    if (nextStatus === 'withdrawn') {
      setMutationError('Employers may not withdraw applications')
      return false
    }
    if (!allowedTransitions[application.status].includes(nextStatus)) {
      setMutationError(`Cannot transition from ${application.status} to ${nextStatus}`)
      return false
    }
    setMovingId(application.id)
    try {
      await transitionStatus(application.id, nextStatus, {
        feedback,
        rejection_reason: nextStatus === 'rejected' ? rejectionReason : null,
      })
      return true
    } catch (caught) {
      setMutationError((caught as ApiError).detail ?? 'Status could not be changed')
      return false
    } finally {
      setMovingId(null)
    }
  }

  const scheduleInterview = (applicationId: number) => {
    window.sessionStorage.setItem('interview_application_id', String(applicationId))
    onNavigateToInterviews?.(applicationId)
  }
  const showCompanyGroups = companyFilter === 'all' || ownedCompanies.length > 1
  const renderEmployerCard = (application: Application) => (
    <EmployerApplicationCard
      key={application.id}
      application={application}
      companyName={companyName(application.company_id)}
      moving={movingId === application.id}
      onStatusChange={changeEmployerStatus}
      onSchedule={scheduleInterview}
    />
  )
  const renderEmployerApplications = (
    items: Application[],
    groups: ReturnType<typeof groupApplicationsByCompany>,
    queueName: 'open' | 'closed',
  ) => {
    if (items.length === 0) {
      return (
        <GlassCard className="p-8 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">No {queueName} applications</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">No {queueName} applications match the current filters.</p>
        </GlassCard>
      )
    }
    return showCompanyGroups
      ? groups.map((group) => (
        <section key={group.id} aria-label={`${group.name} ${queueName} applications`}>
          <div className="mb-2 flex items-center justify-between rounded-lg border border-[var(--hairline)] bg-[var(--bg-slate)] px-3 py-2">
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">{group.name}</h4>
            <span className="font-mono-code tabular rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
              {group.applications.length} {group.applications.length === 1 ? 'applicant' : 'applicants'}
            </span>
          </div>
          <div className="grid gap-4">{group.applications.map(renderEmployerCard)}</div>
        </section>
      ))
      : items.map(renderEmployerCard)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-[var(--text-secondary)]">{employerMode ? 'Incoming candidate reviews' : 'All opportunities'}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Applications</h2>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          {employerMode && (
            <div role="group" aria-label="Application queue" className="inline-flex h-10 items-center rounded-lg border border-[var(--hairline)] bg-[var(--bg-slate)] p-1">
              {[
                { value: 'open' as const, label: 'Open', count: openApplications.length },
                { value: 'closed' as const, label: 'Closed', count: closedApplications.length },
                { value: 'all' as const, label: 'All', count: openApplications.length + closedApplications.length },
              ].map((queue) => (
                <button
                  key={queue.value}
                  type="button"
                  aria-pressed={employerQueue === queue.value}
                  onClick={() => setEmployerQueue(queue.value)}
                  className={`h-8 rounded-md px-2.5 text-[11px] font-medium quiet-transition ${
                    employerQueue === queue.value
                      ? 'bg-white text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {queue.label} <span className="font-mono-code tabular">({queue.count})</span>
                </button>
              ))}
            </div>
          )}
          {!employerMode && (
            <button type="button" onClick={() => setEditing(null)} className="quiet-transition flex h-10 items-center gap-2 rounded-lg border border-cyan-200/15 bg-cyan-200/[0.08] px-3.5 text-sm font-medium text-[var(--accent-cyan)]">
              <Plus size={16} aria-hidden="true" /> Add application
            </button>
          )}
          <div className="flex h-10 shrink-0 items-center rounded-lg border border-[var(--hairline)] p-1">
            <button type="button" onClick={() => setViewMode('table')} aria-label="Table view" className={`grid h-8 w-9 place-items-center rounded-md ${viewMode === 'table' ? 'bg-cyan-100/[0.09] text-[var(--accent-cyan)]' : 'text-[var(--text-muted)]'}`}>
              <LayoutList size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setViewMode('board')} aria-label="Board view" className={`grid h-8 w-9 place-items-center rounded-md ${viewMode === 'board' ? 'bg-cyan-100/[0.09] text-[var(--accent-cyan)]' : 'text-[var(--text-muted)]'}`}>
              <Columns3 size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="min-w-0 text-xs text-[var(--text-muted)]">
          Search
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Role, company, location"
            className="mt-1 block h-10 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-sm text-[var(--text-primary)]"
          />
        </label>
        {employerMode && (
          <label className="min-w-0 text-xs text-[var(--text-muted)]">
            Company
            <select
              value={companyFilter}
              onChange={(event) => setCompanyFilter(event.target.value)}
              className="mt-1 block h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="all">All companies</option>
              {ownedCompanies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name} ({company.applicantCount})
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="min-w-0 text-xs text-[var(--text-muted)]">
          Status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as ApplicationStatus | 'all')} className="mt-1 block h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]">
            <option value="all">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs text-[var(--text-muted)]">
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} className="mt-1 block h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]">
            <option value="updated-desc">Updated, newest</option>
            <option value="updated-asc">Updated, oldest</option>
            <option value="status">Status</option>
            <option value="company">Company</option>
          </select>
        </label>
      </div>

      {(mutationError || error) && (
        <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-sm text-[#d5adb5]">
          {mutationError ?? error}
        </p>
      )}
      {loading && <p className="text-sm text-[var(--text-muted)]">Loading applications...</p>}

      {!loading && employerMode && (
        <div className="space-y-5">
          {employerQueue === 'all' ? (
            <>
              <section aria-labelledby="open-applications-heading" className="space-y-3 rounded-2xl border border-emerald-800/15 bg-emerald-800/[0.025] p-4">
                <header className="flex items-center justify-between gap-3">
                  <h3 id="open-applications-heading" className="text-sm font-semibold text-[var(--text-primary)]">Open applications ({openApplications.length})</h3>
                  <span className="rounded-full border border-emerald-800/15 bg-emerald-800/[0.05] px-2.5 py-1 text-[10px] font-medium text-[var(--accent-emerald)]">Active queue</span>
                </header>
                <div className="space-y-4">{renderEmployerApplications(openApplications, openCompanyGroups, 'open')}</div>
              </section>
              <section aria-labelledby="closed-applications-heading" className="space-y-3 rounded-2xl border border-[var(--hairline-strong)] bg-[var(--bg-slate)]/60 p-4">
                <header className="flex items-center justify-between gap-3">
                  <h3 id="closed-applications-heading" className="text-sm font-semibold text-[var(--text-primary)]">Closed applications ({closedApplications.length})</h3>
                  <span className="rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-secondary)]">Finalized</span>
                </header>
                <div className="space-y-4">{renderEmployerApplications(closedApplications, closedCompanyGroups, 'closed')}</div>
              </section>
            </>
          ) : employerQueue === 'open' ? (
            <section aria-labelledby="open-applications-heading" className="space-y-3">
              <h3 id="open-applications-heading" className="text-sm font-semibold text-[var(--text-primary)]">Open applications ({openApplications.length})</h3>
              <div className="space-y-4">{renderEmployerApplications(openApplications, openCompanyGroups, 'open')}</div>
            </section>
          ) : (
            <section aria-labelledby="closed-applications-heading" className="space-y-3">
              <h3 id="closed-applications-heading" className="text-sm font-semibold text-[var(--text-primary)]">Closed applications ({closedApplications.length})</h3>
              <div className="space-y-4">{renderEmployerApplications(closedApplications, closedCompanyGroups, 'closed')}</div>
            </section>
          )}
        </div>
      )}

      {!loading && !employerMode && viewMode === 'table' && (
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

      {!loading && !employerMode && viewMode === 'board' && (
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
