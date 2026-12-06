import { ArrowUpRight, CalendarDays } from 'lucide-react'
import { GlassCard, MetricTile, StatusBadge } from '../components/primitives'
import type { StatusTone } from '../components/primitives'
import { useWorkspace } from '../data/WorkspaceContext'

export function PipelineOverview() {
  const { applications, companies, loading, error } = useWorkspace()
  const activeStatuses = new Set(['applied', 'assessment', 'interview'])
  const activeCount = applications.filter((item) => activeStatuses.has(item.status)).length
  const interviewCount = applications.filter((item) => item.status === 'interview').length
  const offerCount = applications.filter((item) => item.status === 'offer').length
  const recent = applications.slice(0, 5)
  const nextInterview = applications.find((item) => item.status === 'interview')
  const companyName = (companyId: number | null) => companies.find((item) => item.id === companyId)?.name ?? 'Independent'

  return (
    <div className="space-y-6">
      <div>
        <p className="tabular text-sm text-[var(--text-secondary)]">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: '2-digit', month: 'short' })}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight md:text-[28px]">A steady pipeline, clearly held.</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label="Applications" value={applications.length.toString().padStart(2, '0')} detail="In your workspace" />
        <MetricTile label="Active stages" value={activeCount.toString().padStart(2, '0')} detail={`Across ${new Set(applications.map((item) => item.company_id)).size} companies`} />
        <MetricTile label="Interviews" value={interviewCount.toString().padStart(2, '0')} detail="Pipeline interviews" />
        <MetricTile label="Offers" value={offerCount.toString().padStart(2, '0')} detail="Awaiting your decision" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <GlassCard className="p-5 md:p-6">
          <div className="flex items-center justify-between">
            <div><p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Recent activity</p><h3 className="mt-2 text-lg font-semibold">Application movement</h3></div>
            <button type="button" className="quiet-transition flex items-center gap-1.5 text-sm text-[var(--accent-cyan)]">View all <ArrowUpRight size={15} aria-hidden="true" /></button>
          </div>
          <div className="mt-5 divide-y divide-[var(--hairline)]">
            {loading && <p className="py-6 text-sm text-[var(--text-muted)]">Loading application movement...</p>}
            {!loading && error && <p role="alert" className="py-6 text-sm text-[var(--accent-rose)]">{error}</p>}
            {!loading && !error && recent.map((application) => (
              <div key={application.id} className="flex items-center justify-between gap-4 py-4">
                <div><p className="text-sm font-medium">{companyName(application.company_id)}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{application.role}</p></div>
                <StatusBadge status={application.status as StatusTone} />
              </div>
            ))}
            {!loading && !error && recent.length === 0 && <p className="py-6 text-sm text-[var(--text-muted)]">No applications yet.</p>}
          </div>
        </GlassCard>
        <GlassCard className="p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Interview milestone</p>
          <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-700/20 bg-amber-700/[0.05] text-[var(--accent-amber)]"><CalendarDays size={20} aria-hidden="true" /></div>
          <h3 className="mt-5 text-lg font-semibold">{nextInterview ? 'Interview stage active' : 'No interviews yet'}</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
            {nextInterview
              ? `${companyName(nextInterview.company_id)} · ${nextInterview.role}`
              : 'Your next interview-stage application will appear here.'}
          </p>
          <p className="tabular mt-5 border-t border-[var(--hairline)] pt-4 text-xs text-[var(--text-muted)]">
            {interviewCount === 0 ? '0 applications at interview stage' : `${interviewCount} ${interviewCount === 1 ? 'application' : 'applications'} at interview stage`}
          </p>
        </GlassCard>
      </div>
    </div>
  )
}
