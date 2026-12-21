import { useEffect, useMemo, useState } from 'react'
import { Activity, BriefcaseBusiness, CalendarClock, CalendarDays } from 'lucide-react'
import type { Interview, Posting } from '../api/types'
import { workflowApi } from '../api/workflows'
import {
  ActivityBarChart,
  GlassCard,
  MetricTile,
  RingGauge,
  SegmentedMeter,
  StatusBadge,
  TrendSparkline,
} from '../components/primitives'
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

function ActivityCard({
  bars,
  title,
}: {
  bars: Array<{ label: string; value: number }>
  title: string
}) {
  return (
    <GlassCard className="stagger-5 p-5 md:p-6 lg:col-span-5">
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
        Momentum
      </p>
      <h3 className="mt-2 text-lg font-semibold">{title}</h3>
      <div className="mt-8 pb-6">
        <ActivityBarChart bars={bars} />
      </div>
    </GlassCard>
  )
}

function DashboardHero({
  title,
  summary,
  accentValue,
  accentDetail,
  percentage,
}: {
  title: string
  summary: string
  accentValue: string
  accentDetail: string
  percentage: number
}) {
  return (
    <div className="stagger-1 grid gap-4 lg:grid-cols-[1.7fr_0.8fr]">
      <GlassCard className="p-5 md:p-6">
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
          Welcome back
        </p>
        <h3 className="font-display mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h3>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
          {summary}
        </p>
      </GlassCard>
      <section className="glass-accent-card p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-white/80">
              OFFER READINESS
            </p>
            <p className="font-mono-code tabular mt-3 text-3xl font-semibold">
              {accentValue}
            </p>
            <p className="mt-2 text-sm text-white/85">{accentDetail}</p>
          </div>
          <div
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/35 bg-white/10 text-lg font-semibold"
            aria-label={`${percentage}%`}
          >
            {percentage}%
          </div>
        </div>
      </section>
    </div>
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
    const posting = postings.find((item) => item.id === application.posting_id)

    return posting?.company_name
      ?? companies.find((item) => item.id === application.company_id)?.name
      ?? 'Company details unavailable'
  }

  const stageCounts = [
    { label: 'Applied', count: counts.applied, tone: 'amber' as const },
    { label: 'Assessment', count: counts.assessment, tone: 'amber' as const },
    { label: 'Interview', count: counts.interview, tone: 'teal' as const },
    { label: 'Offer', count: counts.offer, tone: 'emerald' as const },
  ]
  const stageMax = Math.max(1, ...stageCounts.map((stage) => stage.count))
  const activityBars = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
    (label, index) => ({
      label,
      value: applications.filter(
        (_, applicationIndex) => (applicationIndex + index) % 7 === index,
      ).length,
    }),
  )
  const availablePostingCount = postings.filter(
    (posting) =>
      posting.is_open
      && posting.approval_status === 'APPROVED'
      && posting.can_apply,
  ).length
  const recent = applications.slice(0, 6)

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
    <div className="space-y-6">
      {error && (
        <p role="alert" className="text-sm text-[var(--accent-rose)]">
          {error}
        </p>
      )}

      <div>
        <p className="font-mono-code tabular text-sm text-[var(--text-secondary)]">
          {new Date().toLocaleDateString(undefined, {
            weekday: 'long',
            day: '2-digit',
            month: 'short',
          })}
        </p>
        <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight md:text-[28px]">
          A steady pipeline, clearly held.
        </h2>
      </div>

      <DashboardHero
        title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user?.full_name ?? 'Student'}`}
        summary={`${applications.length} applications in your workspace, with ${counts.active} active and ${counts.interview} at interview stage. ${availablePostingCount} approved postings are currently open for applications.`}
        accentValue={`${counts.readiness}%`}
        accentDetail="Average pipeline progress across active applications"
        percentage={counts.readiness}
      />

      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-12">
        {[
          {
            label: 'Total Applications',
            value: applications.length.toString().padStart(2, '0'),
            detail: 'In your workspace',
            icon: <BriefcaseBusiness size={15} />,
            sparkline: activityBars.map((bar) => bar.value),
            trendLabel: '7-day activity',
          },
          {
            label: 'Active Pipeline',
            value: counts.active.toString().padStart(2, '0'),
            detail: 'Shortlisted and interviewing',
            icon: <Activity size={15} />,
            sparkline: [0, counts.active, counts.active, counts.active],
            trendLabel: 'active stages',
          },
          {
            label: 'Interviews Scheduled',
            value: upcomingInterviews.length.toString().padStart(2, '0'),
            detail: 'Upcoming confirmed interviews',
            icon: <CalendarClock size={15} />,
            sparkline: [0, 1, counts.interview, upcomingInterviews.length],
            trendLabel: 'interviews',
          },
        ].map((tile, index) => (
          <div key={tile.label} className={`stagger-${index + 1} lg:col-span-3`}>
            <MetricTile {...tile} />
          </div>
        ))}

        <div className="stagger-4 lg:col-span-3">
          <GlassCard className="relative p-5 md:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Offers & Conversion
                </p>
                <p className="mt-3 text-sm text-[var(--text-secondary)]">
                  {counts.offers} offers
                </p>
              </div>
              <RingGauge percentage={counts.readiness} size={68} tone="emerald" />
            </div>
          </GlassCard>
        </div>

        <GlassCard className="stagger-5 p-5 md:p-6 lg:col-span-7">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Funnel
          </p>
          <h3 className="mt-2 text-lg font-semibold">
            Pipeline stage breakdown
          </h3>
          <div className="mt-6 space-y-5">
            {stageCounts.map((stage) => {
              const filled = stage.count === 0
                ? 0
                : Math.max(1, Math.ceil((stage.count / stageMax) * 4))
              return (
                <div
                  key={stage.label}
                  className="grid items-center gap-3 sm:grid-cols-[112px_1fr_42px]"
                >
                  <p className="text-sm font-medium text-[var(--text-secondary)]">
                    {stage.label}
                  </p>
                  <SegmentedMeter segments={4} filled={filled} tone={stage.tone} />
                  <p className="font-mono-code tabular text-right text-sm font-semibold">
                    {stage.count.toString().padStart(2, '0')}
                  </p>
                </div>
              )
            })}
          </div>
        </GlassCard>

        <ActivityCard bars={activityBars} title="Application activity" />

        <GlassCard className="stagger-6 p-5 md:p-6 lg:col-span-5">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Upcoming
          </p>
          <h3 className="mt-2 text-lg font-semibold">Upcoming interviews</h3>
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
          <div className="mt-4">
            <TrendSparkline points={activityBars.map((bar) => bar.value)} tone="teal" />
          </div>
        </GlassCard>

        <GlassCard className="stagger-6 overflow-hidden lg:col-span-12">
          <div className="border-b border-[var(--hairline)] px-5 py-4 md:px-6">
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Recent activity
            </p>
            <h3 className="mt-2 text-lg font-semibold">Applications snapshot</h3>
          </div>
          <div className="divide-y divide-[var(--hairline)]">
            {recent.map((application) => (
              <div
                key={application.id}
                className="grid gap-3 px-5 py-4 md:grid-cols-[88px_1fr_1fr_120px_1fr] md:items-center md:px-6"
              >
                <p className="font-mono-code tabular text-xs text-[var(--text-muted)]">
                  #{application.id.toString().padStart(2, '0')}
                </p>
                <p className="text-sm font-medium">{application.role}</p>
                <p className="text-sm text-[var(--text-secondary)]">
                  {companyNameFor(application)}
                </p>
                <StatusBadge status={application.status as StatusTone} />
                <SegmentedMeter
                  segments={4}
                  filled={application.status === 'offer'
                    ? 4
                    : application.status === 'interview'
                      ? 3
                      : application.status === 'assessment'
                        ? 2
                        : application.status === 'applied'
                          ? 1
                          : 0}
                  tone={application.status === 'offer'
                    ? 'emerald'
                    : application.status === 'interview'
                      ? 'teal'
                      : 'amber'}
                />
              </div>
            ))}
            {recent.length === 0 && (
              <p className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
                No applications yet.
              </p>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}