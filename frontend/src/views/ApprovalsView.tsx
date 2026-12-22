import { useCallback, useState } from 'react'
import type {
  ApprovalDecision,
  ApprovalPosting,
  ApprovalQueue,
  ApprovalStatus,
  EmployerCompanyProfile,
  OfficerApproval,
  OfficerApprovalStatus,
  OfficerReviewDecision,
  PostingStatus,
} from '../api/types'
import type { ApiError } from '../api/client'
import { workflowApi } from '../api/workflows'
import { GlassCard } from '../components/primitives'
import { useAsyncResource } from '../data/useAsyncResource'

type ApprovalItem = EmployerCompanyProfile | ApprovalPosting
type ApprovalSection = 'companies' | 'postings'
type ReviewStatus = ApprovalStatus | PostingStatus

const statusClass: Record<ReviewStatus, string> = {
  PENDING: 'border-amber-700/20 bg-amber-700/[0.06] text-[var(--accent-amber)]',
  APPROVED: 'border-emerald-800/20 bg-emerald-800/[0.06] text-[var(--accent-emerald)]',
  REJECTED: 'border-rose-800/20 bg-rose-800/[0.05] text-[var(--accent-rose)]',
  DRAFT: 'border-[var(--hairline)] bg-[#fcfbf8] text-[var(--text-secondary)]',
  CLOSED: 'border-[var(--hairline)] bg-[#fcfbf8] text-[var(--text-secondary)]',
}
const officerStatusClass: Record<OfficerApprovalStatus, string> = {
  pending: statusClass.PENDING,
  approved: statusClass.APPROVED,
  rejected: statusClass.REJECTED,
}

function isCompany(item: ApprovalItem): item is EmployerCompanyProfile {
  return 'company_name' in item
}

function statusOf(item: ApprovalItem): ReviewStatus {
  return isCompany(item) ? item.approval_status : item.status
}

export function ApprovalsView() {
  const [section, setSection] = useState<ApprovalSection>('companies')
  const [queue, setQueue] = useState<ApprovalQueue>('pending')
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [officerReviewNotes, setOfficerReviewNotes] = useState<Record<number, string>>({})
  const [officerBusyId, setOfficerBusyId] = useState<number | null>(null)
  const [officerActionError, setOfficerActionError] = useState<string | null>(null)

  const load = useCallback(() => (
    section === 'companies'
      ? workflowApi.getApprovalCompanies(queue)
      : workflowApi.getApprovalPostings(queue)
  ), [section, queue])
  const resource = useAsyncResource<ApprovalItem[]>(load)
  const officerResource = useAsyncResource<OfficerApproval[]>(workflowApi.listOfficerApprovals)

  const review = async (item: ApprovalItem, decision: ApprovalDecision) => {
    const key = `${section}-${item.id}`
    setBusyKey(key)
    setActionError(null)
    try {
      const notes = reviewNotes[key]?.trim() || null
      if (isCompany(item)) await workflowApi.reviewCompany(item.id, decision, notes)
      else await workflowApi.reviewPosting(item.id, decision, notes)
      resource.reload()
    } catch (caught) {
      setActionError((caught as ApiError).detail ?? 'The review decision could not be saved')
    } finally {
      setBusyKey(null)
    }
  }

  const reviewOfficer = async (
    item: OfficerApproval,
    decision: OfficerReviewDecision,
  ) => {
    setOfficerBusyId(item.id)
    setOfficerActionError(null)
    try {
      const notes = officerReviewNotes[item.id]?.trim() || null
      await workflowApi.reviewOfficerApproval(item.id, decision, notes)
      officerResource.reload()
    } catch (caught) {
      setOfficerActionError((caught as ApiError).detail ?? 'The officer review decision could not be saved')
    } finally {
      setOfficerBusyId(null)
    }
  }

  const items = resource.loading || resource.error ? [] : resource.data ?? []
  const officerItems = officerResource.loading || officerResource.error
    ? []
    : officerResource.data ?? []

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-[var(--text-secondary)]">Placement Officer workspace</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Approval queue</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Review company profiles and internship postings using your authenticated officer account.</p>
      </header>

      <section className="space-y-4" aria-labelledby="officer-requests-title">
        <header>
          <h3 id="officer-requests-title" className="text-lg font-semibold tracking-tight">
            Placement Officer Requests
          </h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Review account requests from new Placement Officers.
          </p>
        </header>
        {(officerResource.error || officerActionError) && (
          <p role="alert" className="rounded-lg border border-rose-800/20 bg-rose-50 px-3 py-2 text-sm text-[var(--accent-rose)]">
            {officerActionError ?? officerResource.error}
          </p>
        )}
        {officerResource.loading && (
          <p className="text-sm text-[var(--text-muted)]">Loading officer requests…</p>
        )}
        {!officerResource.loading && officerItems.length === 0 && (
          <GlassCard className="p-6 text-center text-sm text-[var(--text-secondary)]">
            No Placement Officer requests to review.
          </GlassCard>
        )}
        <div className="grid gap-3 xl:grid-cols-2">
          {officerItems.map((item) => (
            <GlassCard key={item.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold">{item.full_name}</h4>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.email}</p>
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    Requested {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold capitalize ${
                  officerStatusClass[item.officer_approval_status]
                }`}>
                  {item.officer_approval_status}
                </span>
              </div>
              {item.officer_approval_status === 'pending' && (
                <div className="mt-4 space-y-3 border-t border-[var(--hairline)] pt-4">
                  <label className="block text-xs text-[var(--text-muted)]">
                    Review notes (optional)
                    <textarea
                      rows={2}
                      maxLength={5000}
                      value={officerReviewNotes[item.id] ?? ''}
                      onChange={(event) => setOfficerReviewNotes((current) => ({ ...current, [item.id]: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={officerBusyId === item.id}
                      onClick={() => void reviewOfficer(item, 'approved')}
                      className="h-9 rounded-lg border border-emerald-800/20 bg-emerald-800/[0.06] px-3 text-xs text-[var(--accent-emerald)] disabled:opacity-50"
                    >
                      {officerBusyId === item.id ? 'Saving…' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      disabled={officerBusyId === item.id}
                      onClick={() => void reviewOfficer(item, 'rejected')}
                      className="h-9 rounded-lg border border-rose-800/20 bg-rose-800/[0.05] px-3 text-xs text-[var(--accent-rose)] disabled:opacity-50"
                    >
                      {officerBusyId === item.id ? 'Saving…' : 'Reject'}
                    </button>
                  </div>
                </div>
              )}
            </GlassCard>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {(['companies', 'postings'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={section === value}
            onClick={() => { setSection(value); setActionError(null) }}
            className={`h-10 rounded-lg border px-4 text-sm capitalize ${
              section === value
                ? 'border-amber-800/20 bg-amber-800/[0.06] text-[var(--accent-amber)]'
                : 'border-[var(--hairline)] bg-white text-[var(--text-secondary)]'
            }`}
          >
            {value}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          Review status
          <select
            value={queue}
            onChange={(event) => setQueue(event.target.value as ApprovalQueue)}
            className="h-10 rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]"
          >
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
          </select>
        </label>
      </div>

      {(resource.error || actionError) && (
        <p role="alert" className="rounded-lg border border-rose-800/20 bg-rose-50 px-3 py-2 text-sm text-[var(--accent-rose)]">
          {actionError ?? resource.error}
        </p>
      )}
      {resource.loading && <p className="text-sm text-[var(--text-muted)]">Loading review queue…</p>}

      <div className="grid gap-3 xl:grid-cols-2">
        {items.map((item) => {
          const company = isCompany(item)
          const key = `${section}-${item.id}`
          const title = company ? item.company_name : item.title
          const subtitle = company
            ? [item.industry, item.location].filter(Boolean).join(' · ') || 'Company details not listed'
            : `Company #${item.company_id} · ${item.openings} ${item.openings === 1 ? 'opening' : 'openings'}`
          const status = statusOf(item)

          return (
            <GlassCard key={key} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
                </div>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${statusClass[status]}`}>
                  {status}
                </span>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[var(--text-secondary)]">{item.description || 'No description provided.'}</p>
              {company && item.website && (
                <a className="mt-3 inline-block text-sm text-[var(--accent-amber)] underline-offset-4 hover:underline" href={item.website} target="_blank" rel="noreferrer">
                  {item.website}
                </a>
              )}
              {item.review_notes && (
                <p className="mt-4 rounded-lg border border-[var(--hairline)] bg-[#fcfbf8] px-3 py-2 text-sm text-[var(--text-secondary)]">
                  <span className="font-medium text-[var(--text-primary)]">Review notes: </span>{item.review_notes}
                </p>
              )}
              {queue === 'pending' && (
                <div className="mt-4 space-y-3 border-t border-[var(--hairline)] pt-4">
                  <label className="block text-xs text-[var(--text-muted)]">
                    Review notes (optional)
                    <textarea
                      rows={2}
                      maxLength={5000}
                      value={reviewNotes[key] ?? ''}
                      onChange={(event) => setReviewNotes((current) => ({ ...current, [key]: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => void review(item, 'approve')}
                      className="h-9 rounded-lg border border-emerald-800/20 bg-emerald-800/[0.06] px-3 text-xs text-[var(--accent-emerald)] disabled:opacity-50"
                    >
                      {busyKey === key ? 'Saving…' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => void review(item, 'reject')}
                      className="h-9 rounded-lg border border-rose-800/20 bg-rose-800/[0.05] px-3 text-xs text-[var(--accent-rose)] disabled:opacity-50"
                    >
                      {busyKey === key ? 'Saving…' : 'Reject'}
                    </button>
                  </div>
                </div>
              )}
            </GlassCard>
          )
        })}
        {!resource.loading && items.length === 0 && (
          <GlassCard className="p-8 text-center text-sm text-[var(--text-secondary)] xl:col-span-2">
            No {queue} {section} to display.
          </GlassCard>
        )}
      </div>
    </section>
  )
}
