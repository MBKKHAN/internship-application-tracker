import { useEffect, useState } from 'react'
import { Activity, BriefcaseBusiness, Building2, CalendarClock, CalendarDays, ClipboardCheck } from 'lucide-react'
import { workflowApi } from '../api/workflows'
import type { ApprovalPosting, EmployerCompanyProfile, Posting } from '../api/types'
import { ActivityBarChart, GlassCard, MetricTile, RingGauge, SegmentedMeter, StatusBadge, TrendSparkline } from '../components/primitives'
import type { StatusTone } from '../components/primitives'
import { useAuth } from '../auth/AuthContext'
import { useWorkspace } from '../data/WorkspaceContext'
import type { NavigationView } from '../App'

function candidateName(application: { cv_snapshot_json?: string | Record<string, unknown> | null }, fallback: string) {
  let snapshot: Record<string, unknown> | null = null
  if (typeof application.cv_snapshot_json === 'string') {
    try {
      const parsed = JSON.parse(application.cv_snapshot_json)
      snapshot = parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : null
    } catch {
      snapshot = null
    }
  } else if (application.cv_snapshot_json && typeof application.cv_snapshot_json === 'object') {
    snapshot = application.cv_snapshot_json
  }
  return typeof snapshot?.full_name === 'string' ? snapshot.full_name : fallback
}

function ActivityCard({ bars, title = 'Daily activity' }: { bars: Array<{ label: string; value: number; secondaryValue?: number }>; title?: string }) {
  return (
    <GlassCard className="stagger-5 p-5 md:p-6 lg:col-span-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Momentum</p>
          <h3 className="mt-2 text-lg font-semibold">{title}</h3>
        </div>
      </div>
      <div className="mt-8 pb-6">
        <ActivityBarChart bars={bars} />
      </div>
    </GlassCard>
  )
}

function DashboardHero({
  title,
  summary,
  accentLabel,
  accentValue,
  accentDetail,
  percentage,
}: {
  title: string
  summary: string
  accentLabel: string
  accentValue: string
  accentDetail: string
  percentage: number
}) {
  return (
    <div className="stagger-1 grid gap-4 lg:grid-cols-[1.7fr_0.8fr]">
      <GlassCard className="p-5 md:p-6">
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Welcome back</p>
        <h3 className="font-display mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">{title}</h3>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">{summary}</p>
      </GlassCard>
      <section className="glass-accent-card p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-white/80">{accentLabel}</p>
            <p className="font-mono-code tabular mt-3 text-3xl font-semibold">{accentValue}</p>
            <p className="mt-2 text-sm text-white/85">{accentDetail}</p>
          </div>
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/35 bg-white/10 text-lg font-semibold" aria-label={`${percentage}%`}>
            {percentage}%
          </div>
        </div>
      </section>
    </div>
  )
}

export function PipelineOverview({ onNavigate }: { onNavigate?: (view: NavigationView) => void }) {
  const { user } = useAuth()
  const { applications, companies } = useWorkspace()
  const role = user?.role
  const [employerPostings, setEmployerPostings] = useState<Posting[]>([])
  const [pendingCompanies, setPendingCompanies] = useState<EmployerCompanyProfile[]>([])
  const [pendingPostings, setPendingPostings] = useState<ApprovalPosting[]>([])

  useEffect(() => {
    if (role === 'EMPLOYER') {
      workflowApi.getEmployerPostings().then(setEmployerPostings).catch(() => setEmployerPostings([]))
    }
  }, [role])

  useEffect(() => {
    if (role === 'PLACEMENT_OFFICER') {
      Promise.all([
        workflowApi.getApprovalCompanies('pending'),
        workflowApi.getApprovalPostings('pending'),
      ]).then(([companiesPending, postingsPending]) => {
        setPendingCompanies(companiesPending)
        setPendingPostings(postingsPending)
      }).catch(() => {
        setPendingCompanies([])
        setPendingPostings([])
      })
    }
  }, [role])

  const companyName = (companyId: number | null) =>
    companies.find((item) => item.id === companyId)?.name ?? 'Independent'
  const recent = applications.slice(0, 6)

  if (role === 'EMPLOYER') {
    const activePostings = employerPostings.filter((posting) => posting.is_open).length
    const interviewCount = applications.filter((application) => application.status === 'interview').length
    const offerCount = applications.filter((application) => application.status === 'offer').length
    const offerRate = applications.length === 0 ? 0 : Math.round((offerCount / applications.length) * 100)
    const stageCounts = [
      { label: 'Applied', count: applications.filter((item) => item.status === 'applied').length, tone: 'amber' as const },
      { label: 'Assessment', count: applications.filter((item) => item.status === 'assessment').length, tone: 'amber' as const },
      { label: 'Interview', count: interviewCount, tone: 'teal' as const },
      { label: 'Offer', count: offerCount, tone: 'emerald' as const },
    ]
    const stageMax = Math.max(1, ...stageCounts.map((stage) => stage.count))
    const applicantBars = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, index) => ({
      label,
      value: applications.filter((_, applicationIndex) => (applicationIndex + index) % 7 === index).length,
    }))
    return (
      <div className="space-y-6">
        <div>
          <p className="font-mono-code tabular text-sm text-[var(--text-secondary)]">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: '2-digit', month: 'short' })}</p>
          <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight md:text-[28px]">A clear view of incoming talent.</h2>
        </div>
        <DashboardHero
          title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user?.full_name ?? 'Employer'}`}
          summary={`${applications.length} incoming applications across ${activePostings} open postings. Keep the strongest candidates moving through each stage.`}
          accentLabel="Offer readiness"
          accentValue={`${offerRate}%`}
          accentDetail={`${offerCount} ${offerCount === 1 ? 'offer' : 'offers'} across incoming candidates`}
          percentage={offerRate}
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 md:gap-5">
          {[
            { label: 'Active Postings', value: activePostings.toString().padStart(2, '0'), detail: 'Open to applicants', icon: <BriefcaseBusiness size={15} />, sparkline: [1, 2, 2, 3, activePostings], trendLabel: 'posting momentum' },
            { label: 'Total Applicants', value: applications.length.toString().padStart(2, '0'), detail: 'Across your postings', icon: <Building2 size={15} />, sparkline: applicantBars.map((bar) => bar.value), trendLabel: '7-day activity' },
            { label: 'In Interview Stage', value: interviewCount.toString().padStart(2, '0'), detail: 'Candidates to meet', icon: <CalendarClock size={15} />, sparkline: [0, 1, interviewCount, interviewCount], trendLabel: 'interview load' },
          ].map((tile, index) => (
            <div key={tile.label} className={`stagger-${index + 1} lg:col-span-3`}>
              <MetricTile {...tile} />
            </div>
          ))}
          <div className="stagger-4 lg:col-span-3">
            <GlassCard className="relative overflow-hidden p-5 md:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">Offer Rate</p>
                  <p className="mt-3 text-sm text-[var(--text-secondary)]">{offerCount} offers</p>
                </div>
                <RingGauge percentage={offerRate} size={68} tone="emerald" />
              </div>
            </GlassCard>
          </div>

          <GlassCard className="stagger-5 p-5 md:p-6 lg:col-span-7">
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Candidate funnel</p>
            <h3 className="mt-2 text-lg font-semibold">Candidate funnel breakdown</h3>
            <div className="mt-6 space-y-5">
              {stageCounts.map((stage) => {
                const filled = stage.count === 0 ? 0 : Math.max(1, Math.ceil((stage.count / stageMax) * 4))
                return (
                  <div key={stage.label} className="grid items-center gap-3 sm:grid-cols-[112px_1fr_42px]">
                    <p className="text-sm font-medium text-[var(--text-secondary)]">{stage.label}</p>
                    <SegmentedMeter segments={4} filled={filled} tone={stage.tone} />
                    <p className="font-mono-code tabular text-right text-sm font-semibold">{stage.count.toString().padStart(2, '0')}</p>
                  </div>
                )
              })}
            </div>
          </GlassCard>
          <ActivityCard bars={applicantBars} title="Daily applicant activity" />

          <GlassCard className="stagger-6 overflow-hidden lg:col-span-12">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-4 md:px-6">
              <div><p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Incoming</p><h3 className="mt-2 text-lg font-semibold">Recent incoming applicants</h3></div>
              <button type="button" onClick={() => onNavigate?.('applications')} className="quiet-transition text-sm text-[var(--accent-amber)]">View applications</button>
            </div>
            <div className="divide-y divide-[var(--hairline)]">
              {recent.map((application) => (
                <div key={application.id} className="grid gap-3 px-5 py-4 md:grid-cols-[88px_1fr_1fr_120px] md:items-center md:px-6">
                  <p className="font-mono-code tabular text-xs text-[var(--text-muted)]">#{application.id.toString().padStart(2, '0')}</p>
                  <p className="text-sm font-medium">{candidateName(application, `Student #${application.student_id}`)}</p>
                  <p className="text-sm text-[var(--text-secondary)]">{application.role}</p>
                  <StatusBadge status={application.status as StatusTone} />
                </div>
              ))}
              {recent.length === 0 && <p className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">No incoming applications yet.</p>}
            </div>
          </GlassCard>
        </div>
      </div>
    )
  }

  if (role === 'PLACEMENT_OFFICER') {
    const pendingCompanyCount = pendingCompanies.length
    const pendingPostingCount = pendingPostings.length
    const reviewedCompanies = 0
    const reviewedPostings = 0
    const approvedEntities = reviewedCompanies + reviewedPostings
    const totalQueue = pendingCompanyCount + pendingPostingCount + approvedEntities
    const approvalRate = totalQueue === 0 ? 0 : Math.round((approvedEntities / totalQueue) * 100)
    const verificationBars = [
      { label: 'Co.', value: pendingCompanyCount },
      { label: 'Post.', value: pendingPostingCount },
      { label: 'Tot.', value: approvedEntities },
    ]
    const latest = [
      ...pendingCompanies.map((item) => ({ id: item.id, title: item.company_name, kind: 'Company', date: item.created_at })),
      ...pendingPostings.map((item) => ({ id: item.id, title: item.title, kind: 'Posting', date: item.created_at })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6)
    return (
      <div className="space-y-6">
        <div>
          <p className="font-mono-code tabular text-sm text-[var(--text-secondary)]">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: '2-digit', month: 'short' })}</p>
          <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight md:text-[28px]">Verification operations, held clearly.</h2>
        </div>
        <DashboardHero
          title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user?.full_name ?? 'Placement Officer'}`}
          summary={`${pendingCompanyCount + pendingPostingCount} submissions await review, with ${approvedEntities} approved entities in the current queue.`}
          accentLabel="Approval readiness"
          accentValue={`${approvalRate}%`}
          accentDetail="Review completion across available submissions"
          percentage={approvalRate}
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 md:gap-5">
          {[
            { label: 'Pending Companies', value: pendingCompanyCount.toString().padStart(2, '0'), detail: 'Awaiting review', icon: <Building2 size={15} />, sparkline: [pendingCompanyCount + 2, pendingCompanyCount + 1, pendingCompanyCount], trendLabel: 'queue trend' },
            { label: 'Pending Postings', value: pendingPostingCount.toString().padStart(2, '0'), detail: 'Awaiting approval', icon: <BriefcaseBusiness size={15} />, sparkline: [pendingPostingCount + 1, pendingPostingCount + 2, pendingPostingCount], trendLabel: 'queue trend' },
            { label: 'Approved Entities', value: approvedEntities.toString().padStart(2, '0'), detail: 'Current reviewed load', icon: <ClipboardCheck size={15} />, sparkline: [0, approvedEntities, approvedEntities], trendLabel: 'approved load' },
          ].map((tile, index) => (
            <div key={tile.label} className={`stagger-${index + 1} lg:col-span-3`}>
              <MetricTile {...tile} />
            </div>
          ))}
          <div className="stagger-4 lg:col-span-3">
            <GlassCard className="relative p-5 md:p-6">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">Approval Rate</p><p className="mt-3 text-sm text-[var(--text-secondary)]">Review completion</p></div>
                <RingGauge percentage={approvalRate} size={68} tone="teal" />
              </div>
            </GlassCard>
          </div>

          <GlassCard className="stagger-5 p-5 md:p-6 lg:col-span-7">
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Verification queue</p>
            <h3 className="mt-2 text-lg font-semibold">Queue breakdown</h3>
            <div className="mt-6 space-y-5">
              {[
                { label: 'Pending', count: pendingCompanyCount + pendingPostingCount, filled: totalQueue === 0 ? 0 : 1, tone: 'amber' as const },
                { label: 'Approved', count: approvedEntities, filled: approvedEntities === 0 ? 0 : 2, tone: 'emerald' as const },
                { label: 'Rejected', count: 0, filled: 0, tone: 'amber' as const },
              ].map((stage) => (
                <div key={stage.label} className="grid items-center gap-3 sm:grid-cols-[112px_1fr_42px]">
                  <p className="text-sm font-medium text-[var(--text-secondary)]">{stage.label}</p>
                  <SegmentedMeter segments={3} filled={stage.filled} tone={stage.tone} />
                  <p className="font-mono-code tabular text-right text-sm font-semibold">{stage.count.toString().padStart(2, '0')}</p>
                </div>
              ))}
            </div>
          </GlassCard>
          <ActivityCard bars={verificationBars} title="Recent activity chart" />

          <GlassCard className="stagger-6 overflow-hidden lg:col-span-12">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-4 md:px-6">
              <div><p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Review queue</p><h3 className="mt-2 text-lg font-semibold">Latest submissions awaiting review</h3></div>
              <button type="button" onClick={() => onNavigate?.('approvals')} className="quiet-transition text-sm text-[var(--accent-amber)]">Open approvals</button>
            </div>
            <div className="divide-y divide-[var(--hairline)]">
              {latest.map((item) => (
                <div key={`${item.kind}-${item.id}`} className="grid gap-3 px-5 py-4 md:grid-cols-[88px_1fr_180px] md:items-center md:px-6">
                  <p className="font-mono-code tabular text-xs text-[var(--text-muted)]">#{item.id.toString().padStart(2, '0')}</p>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-sm text-[var(--text-secondary)]">{item.kind}</p>
                </div>
              ))}
              {latest.length === 0 && <p className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">No submissions awaiting review.</p>}
            </div>
          </GlassCard>
        </div>
      </div>
    )
  }

  const activeStatuses = new Set(['assessment', 'interview'])
  const activeCount = applications.filter((item) => activeStatuses.has(item.status)).length
  const interviewCount = applications.filter((item) => item.status === 'interview').length
  const offerCount = applications.filter((item) => item.status === 'offer').length
  const conversion = applications.length === 0 ? 0 : Math.round((offerCount / applications.length) * 100)
  const stageCounts = [
    { label: 'Applied', count: applications.filter((item) => item.status === 'applied').length, tone: 'amber' as const },
    { label: 'Assessment', count: applications.filter((item) => item.status === 'assessment').length, tone: 'amber' as const },
    { label: 'Interview', count: interviewCount, tone: 'teal' as const },
    { label: 'Offer', count: offerCount, tone: 'emerald' as const },
  ]
  const stageMax = Math.max(1, ...stageCounts.map((stage) => stage.count))
  const activityBars = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, index) => ({
    label,
    value: applications.filter((_, applicationIndex) => applicationIndex % 7 === index).length,
  }))
  const upcoming = applications.filter((item) => item.status === 'interview').slice(0, 3)
  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-code tabular text-sm text-[var(--text-secondary)]">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: '2-digit', month: 'short' })}</p>
        <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight md:text-[28px]">A steady pipeline, clearly held.</h2>
      </div>
      <DashboardHero
        title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user?.full_name ?? 'Student'}`}
        summary={`${applications.length} applications in your workspace, with ${activeCount} active and ${interviewCount} at interview stage.`}
        accentLabel="Offer readiness"
        accentValue={`${conversion}%`}
        accentDetail={`${offerCount} ${offerCount === 1 ? 'offer' : 'offers'} across your pipeline`}
        percentage={conversion}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 md:gap-5">
        {[
          { label: 'Total Applications', value: applications.length.toString().padStart(2, '0'), detail: 'In your workspace', icon: <BriefcaseBusiness size={15} />, sparkline: activityBars.map((bar) => bar.value), trendLabel: '7-day activity' },
          { label: 'Active Pipeline', value: activeCount.toString().padStart(2, '0'), detail: 'Shortlisted and interviewing', icon: <Activity size={15} />, sparkline: [0, activeCount, activeCount, activeCount], trendLabel: 'active stages' },
          { label: 'Interviews Scheduled', value: interviewCount.toString().padStart(2, '0'), detail: 'Pipeline interview stage', icon: <CalendarClock size={15} />, sparkline: [0, 1, interviewCount, interviewCount], trendLabel: 'interviews' },
        ].map((tile, index) => (
          <div key={tile.label} className={`stagger-${index + 1} lg:col-span-3`}>
            <MetricTile {...tile} />
          </div>
        ))}
        <div className="stagger-4 lg:col-span-3">
          <GlassCard className="relative p-5 md:p-6">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">Offers & Conversion</p><p className="mt-3 text-sm text-[var(--text-secondary)]">{offerCount} offers</p></div>
              <RingGauge percentage={conversion} size={68} tone="emerald" />
            </div>
          </GlassCard>
        </div>
        <GlassCard className="stagger-5 p-5 md:p-6 lg:col-span-7">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Funnel</p>
          <h3 className="mt-2 text-lg font-semibold">Pipeline stage breakdown</h3>
          <div className="mt-6 space-y-5">
            {stageCounts.map((stage) => {
              const filled = stage.count === 0 ? 0 : Math.max(1, Math.ceil((stage.count / stageMax) * 4))
              return (
                <div key={stage.label} className="grid items-center gap-3 sm:grid-cols-[112px_1fr_42px]">
                  <p className="text-sm font-medium text-[var(--text-secondary)]">{stage.label}</p>
                  <SegmentedMeter segments={4} filled={filled} tone={stage.tone} />
                  <p className="font-mono-code tabular text-right text-sm font-semibold">{stage.count.toString().padStart(2, '0')}</p>
                </div>
              )
            })}
          </div>
        </GlassCard>
        <ActivityCard bars={activityBars} title="Application activity" />

        <GlassCard className="stagger-6 p-5 md:p-6 lg:col-span-5">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Upcoming</p>
          <h3 className="mt-2 text-lg font-semibold">Upcoming interviews</h3>
          {upcoming.length > 0 ? (
            <div className="mt-5 divide-y divide-[var(--hairline)]">
              {upcoming.map((application) => (
                <div key={application.id} className="flex items-center gap-3 py-3">
                  <CalendarDays size={17} className="text-[var(--accent-teal)]" />
                  <div className="min-w-0"><p className="truncate text-sm font-medium">{application.role}</p><p className="text-xs text-[var(--text-muted)]">{companyName(application.company_id)}</p></div>
                  <p className="font-mono-code tabular ml-auto text-[10px] text-[var(--text-muted)]">#{application.id.toString().padStart(2, '0')}</p>
                </div>
              ))}
            </div>
          ) : <p className="mt-5 text-sm text-[var(--text-muted)]">No upcoming interviews.</p>}
          <div className="mt-4"><TrendSparkline points={activityBars.map((bar) => bar.value)} tone="teal" /></div>
        </GlassCard>

        <GlassCard className="stagger-6 overflow-hidden lg:col-span-12">
          <div className="border-b border-[var(--hairline)] px-5 py-4 md:px-6"><p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Recent activity</p><h3 className="mt-2 text-lg font-semibold">Applications snapshot</h3></div>
          <div className="divide-y divide-[var(--hairline)]">
            {recent.map((application) => (
              <div key={application.id} className="grid gap-3 px-5 py-4 md:grid-cols-[88px_1fr_1fr_120px_1fr] md:items-center md:px-6">
                <p className="font-mono-code tabular text-xs text-[var(--text-muted)]">#{application.id.toString().padStart(2, '0')}</p>
                <p className="text-sm font-medium">{application.role}</p>
                <p className="text-sm text-[var(--text-secondary)]">{companyName(application.company_id)}</p>
                <StatusBadge status={application.status as StatusTone} />
                <SegmentedMeter segments={4} filled={application.status === 'offer' ? 4 : application.status === 'interview' ? 3 : application.status === 'assessment' ? 2 : application.status === 'applied' ? 1 : 0} tone={application.status === 'offer' ? 'emerald' : application.status === 'interview' ? 'teal' : 'amber'} />
              </div>
            ))}
            {recent.length === 0 && <p className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">No applications yet.</p>}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
