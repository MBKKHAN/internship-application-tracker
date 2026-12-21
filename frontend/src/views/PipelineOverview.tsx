import { useEffect, useMemo, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { Interview, Posting } from '../api/types'
import { workflowApi } from '../api/workflows'
import { GlassCard, MetricTile, StatusBadge } from '../components/primitives'
import type { StatusTone } from '../components/primitives'
import { useAuth } from '../auth/AuthContext'
import { useWorkspace } from '../data/WorkspaceContext'

type ApplicationItem = ReturnType<typeof useWorkspace>['applications'][number]

type InterviewRecord = {
  interview: Interview
  applicationId: number
}

const normalizeStatus = (status: unknown): string =>
  String(status ?? '').trim().toLowerCase()

const ACTIVE_STATUSES = new Set(['applied', 'assessment', 'interview'])

function ProgressBar({
  label,
  count,
  maximum,
}: {
  label: string
  count: number
  maximum: number
}) {
  const percentage = maximum > 0
    ? Math.min(100, (count / maximum) * 100)
    : 0

  return (
    <div className="grid grid-cols-[90px_1fr_35px] items-center gap-3 sm:grid-cols-[125px_1fr_42px]">
      <span className="text-sm text-[var(--text-secondary)]">{label}</span>

      <div className="h-3 overflow-hidden rounded-full border border-[var(--hairline-strong)] bg-[#eeeae1]">
        <div
          className="h-full rounded-full bg-[#9b7135] transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <span className="font-mono-code tabular text-right text-sm font-semibold">
        {String(count).padStart(2, '0')}
      </span>
    </div>
  )
}

function InterviewCard({
  record,
  application,
  companyName,
}: {
  record: InterviewRecord
  application: ApplicationItem
  companyName: string
}) {
  const { interview } = record

  return (
    <details className="border-b border-[var(--hairline)] py-3 last:border-0">
      <summary className="cursor-pointer list-none">
        <div className="flex items-start gap-3">
          <CalendarDays
            size={18}
            className="mt-1 shrink-0 text-[var(--accent-amber)]"
          />

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{application.role}</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {companyName}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {new Date(interview.scheduled_at).toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-[var(--accent-amber)]">
              View interview details
            </p>
          </div>

          <span className="rounded-full border border-emerald-800/20 bg-emerald-800/[0.06] px-2 py-1 text-[9px] font-semibold text-[var(--accent-emerald)]">
            SCHEDULED
          </span>
        </div>
      </summary>

      <div className="ml-7 mt-3 space-y-3 border-l border-[var(--hairline-strong)] pl-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Company
          </p>
          <p className="mt-1 text-sm">{companyName}</p>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Meeting location / link
          </p>
          <p className="mt-1 break-all text-sm text-[var(--text-secondary)]">
            {interview.mode_or_link?.trim() || 'Not provided by the employer'}
          </p>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Employer meeting notes
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">
            {interview.meeting_notes?.trim() || 'No meeting notes were added.'}
          </p>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          Application #{application.id}
        </p>
      </div>
    </details>
  )
}

export function PipelineOverview() {
  const { user } = useAuth()
  const { applications, companies, error } = useWorkspace()

  const [interviewRecords, setInterviewRecords] = useState<InterviewRecord[]>([])
  const [interviewsLoading, setInterviewsLoading] = useState(false)
  const [interviewsError, setInterviewsError] = useState<string | null>(null)
  const [postings, setPostings] = useState<Posting[]>([])

  useEffect(() => {
    if (user?.role !== 'STUDENT') return

    let active = true

    workflowApi.getStudentPostings()
      .then((items) => {
        if (active) setPostings(items)
      })
      .catch(() => {
        if (active) setPostings([])
      })

    return () => {
      active = false
    }
  }, [user?.id, user?.role])

  useEffect(() => {
    if (user?.role !== 'STUDENT') return

    let active = true

    const loadInterviews = async () => {
      setInterviewsLoading(true)
      setInterviewsError(null)

      if (applications.length === 0) {
        setInterviewRecords([])
        setInterviewsLoading(false)
        return
      }

      const results = await Promise.allSettled(
        applications.map(async (application) => {
          const items = await workflowApi.getInterviews(application.id)

          return items.map((interview) => ({
            interview,
            applicationId: application.id,
          }))
        }),
      )

      if (!active) return

      const successful = results.flatMap((result) =>
        result.status === 'fulfilled' ? result.value : [],
      )

      const failed = results.filter(
        (result) => result.status === 'rejected',
      ).length

      setInterviewRecords(successful)

      if (failed === results.length && results.length > 0) {
        setInterviewsError('Could not load interview records.')
      } else if (failed > 0) {
        setInterviewsError('Some interview records could not be loaded.')
      }

      setInterviewsLoading(false)
    }

    void loadInterviews()

    return () => {
      active = false
    }
  }, [user?.id, user?.role, applications])

  const counts = useMemo(() => {
    const result = {
      applied: 0,
      assessment: 0,
      interview: 0,
      offer: 0,
      active: 0,
      offers: 0,
      readiness: 0,
    }

    // An active scheduled interview takes precedence over the
    // application's older "applied" or "assessment" status.
    const scheduledApplicationIds = new Set(
      interviewRecords
        .filter(({ interview }) => interview.status === 'SCHEDULED')
        .map(({ applicationId }) => applicationId),
    )

    let weightedProgress = 0
    let progressApplications = 0

    applications.forEach((application) => {
      const status = normalizeStatus(application.status)

      if (status === 'offer') {
        result.offer += 1
        result.offers += 1
        weightedProgress += 100
        progressApplications += 1
        return
      }

      if (scheduledApplicationIds.has(application.id)) {
        result.interview += 1
        result.active += 1
        weightedProgress += 75
        progressApplications += 1
        return
      }

      if (status === 'interview') {
        result.interview += 1
        result.active += 1
        weightedProgress += 75
        progressApplications += 1
        return
      }

      if (status === 'assessment') {
        result.assessment += 1
        result.active += 1
        weightedProgress += 50
        progressApplications += 1
        return
      }

      if (status === 'applied') {
        result.applied += 1
        result.active += 1
        weightedProgress += 25
        progressApplications += 1
      }
    })

    result.readiness = progressApplications > 0
      ? Math.round(weightedProgress / progressApplications)
      : 0

    return result
  }, [applications, interviewRecords])

  const upcomingInterviews = useMemo(() => {
    const now = Date.now()

    return interviewRecords
      .filter(({ interview }) =>
        interview.status === 'SCHEDULED'
        && new Date(interview.scheduled_at).getTime() >= now,
      )
      .sort((a, b) =>
        new Date(a.interview.scheduled_at).getTime()
        - new Date(b.interview.scheduled_at).getTime(),
      )
  }, [interviewRecords])

  const companyNameFor = (application: ApplicationItem) => {
    const postingId = (application as ApplicationItem & {
      posting_id?: number | null
    }).posting_id

    const posting = postings.find((item) => item.id === postingId)

    return posting?.company_name
      ?? companies.find((item) => item.id === application.company_id)?.name
      ?? 'Company details unavailable'
  }

  const maximumStage = Math.max(
    1,
    counts.applied,
    counts.assessment,
    counts.interview,
    counts.offer,
  )

  const recent = applications.slice(0, 5)

  if (user?.role === 'EMPLOYER') {
    const employerActive = applications.filter((item) =>
      ACTIVE_STATUSES.has(normalizeStatus(item.status)),
    ).length

    const employerOffers = applications.filter((item) =>
      normalizeStatus(item.status) === 'offer',
    ).length

    return (
      <div className="space-y-5">
        <h2 className="text-2xl font-semibold">Employer overview</h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricTile
            label="Total Applicants"
            value={String(applications.length).padStart(2, '0')}
            detail="Applications received"
          />
          <MetricTile
            label="Active Pipeline"
            value={String(employerActive).padStart(2, '0')}
            detail="Applications in progress"
          />
          <MetricTile
            label="Interview Stage"
            value={String(counts.interview).padStart(2, '0')}
            detail="Candidates interviewing"
          />
          <MetricTile
            label="Offers"
            value={String(employerOffers).padStart(2, '0')}
            detail="Offers made"
          />
        </div>
      </div>
    )
  }

  if (user?.role === 'PLACEMENT_OFFICER') {
    return (
      <div className="space-y-5">
        <h2 className="text-2xl font-semibold">Placement overview</h2>
        <GlassCard className="p-5">
          <p className="text-sm text-[var(--text-secondary)]">
            Review pending companies and internship postings in the Approvals workspace.
          </p>
        </GlassCard>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {error && (
        <p role="alert" className="text-sm text-[var(--accent-rose)]">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Total Applications"
          value={String(applications.length).padStart(2, '0')}
          detail="In your workspace"
        />

        <MetricTile
          label="Active Pipeline"
          value={String(counts.active).padStart(2, '0')}
          detail="Applied, assessment and interview"
        />

        <MetricTile
          label="Interviews Scheduled"
          value={String(upcomingInterviews.length).padStart(2, '0')}
          detail="Upcoming confirmed interviews"
        />

        <GlassCard className="p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Offer Readiness
          </p>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div>
              <p className="tabular text-3xl font-semibold">
                {counts.readiness}%
              </p>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Average pipeline progress
              </p>
            </div>

            <div className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full border-[6px] border-[#e9e5d9] text-sm font-semibold">
              {counts.readiness}%
            </div>
          </div>
        </GlassCard>
      </div>

      <GlassCard className="p-5 md:p-6">
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
          Funnel
        </p>
        <h3 className="mt-2 text-lg font-semibold">
          Pipeline stage breakdown
        </h3>

        <div className="mt-6 space-y-5">
          <ProgressBar label="Applied" count={counts.applied} maximum={maximumStage} />
          <ProgressBar label="Assessment" count={counts.assessment} maximum={maximumStage} />
          <ProgressBar label="Interview" count={counts.interview} maximum={maximumStage} />
          <ProgressBar label="Offer" count={counts.offer} maximum={maximumStage} />
        </div>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Upcoming
          </p>
          <h3 className="mt-2 text-lg font-semibold">
            Upcoming interviews
          </h3>

          {interviewsLoading ? (
            <p className="mt-5 text-sm text-[var(--text-muted)]">
              Loading scheduled interviews…
            </p>
          ) : interviewsError ? (
            <p role="alert" className="mt-5 text-sm text-[var(--accent-rose)]">
              {interviewsError}
            </p>
          ) : upcomingInterviews.length > 0 ? (
            <div className="mt-4">
              {upcomingInterviews.slice(0, 5).map((record) => {
                const application = applications.find(
                  (item) => item.id === record.applicationId,
                )

                if (!application) return null

                return (
                  <InterviewCard
                    key={record.interview.id}
                    record={record}
                    application={application}
                    companyName={companyNameFor(application)}
                  />
                )
              })}
            </div>
          ) : (
            <p className="mt-5 text-sm text-[var(--text-secondary)]">
              No upcoming interviews.
            </p>
          )}
        </GlassCard>

        <GlassCard className="p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Recent activity
          </p>
          <h3 className="mt-2 text-lg font-semibold">
            Applications snapshot
          </h3>

          <div className="mt-4 space-y-3">
            {recent.map((application) => (
              <div
                key={application.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-3 last:border-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {application.role}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {companyNameFor(application)}
                  </p>
                </div>

                <StatusBadge status={application.status as StatusTone} />
              </div>
            ))}

            {recent.length === 0 && (
              <p className="py-5 text-sm text-[var(--text-secondary)]">
                No applications yet.
              </p>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}