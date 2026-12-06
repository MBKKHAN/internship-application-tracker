import { ArrowUpRight, CalendarDays } from 'lucide-react'
import { GlassCard, MetricTile, StatusBadge } from '../components/primitives'
import type { StatusTone } from '../components/primitives'

export function PipelineOverview() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-[var(--text-secondary)]">Tuesday, 06 December</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight md:text-[28px]">A steady pipeline, clearly held.</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label="Applications" value="18" detail="3 added this week" />
        <MetricTile label="Active stages" value="07" detail="Across 5 companies" />
        <MetricTile label="Interviews" value="02" detail="Next on 09 Dec" />
        <MetricTile label="Offers" value="01" detail="Decision window open" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <GlassCard className="p-5 md:p-6">
          <div className="flex items-center justify-between">
            <div><p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Recent activity</p><h3 className="mt-2 text-lg font-semibold">Application movement</h3></div>
            <button type="button" className="quiet-transition flex items-center gap-1.5 text-sm text-[var(--accent-cyan)]">View all <ArrowUpRight size={15} aria-hidden="true" /></button>
          </div>
          <div className="mt-5 divide-y divide-[var(--hairline)]">
            {[
              ['Northstar Labs', 'Backend Intern', 'interview'],
              ['Cinder Works', 'Product Intern', 'applied'],
              ['Helio Systems', 'Data Intern', 'assessment'],
            ].map(([company, role, status]) => (
              <div key={company} className="flex items-center justify-between gap-4 py-4">
                <div><p className="text-sm font-medium">{company}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{role}</p></div>
                <StatusBadge status={status as StatusTone} />
              </div>
            ))}
          </div>
        </GlassCard>
        <GlassCard className="p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Next milestone</p>
          <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--hairline)] bg-cyan-100/[0.05] text-[var(--accent-cyan)]"><CalendarDays size={20} aria-hidden="true" /></div>
          <h3 className="mt-5 text-lg font-semibold">Technical interview</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">Northstar Labs · 09 December, 14:30</p>
          <button type="button" className="quiet-transition mt-6 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white/[0.035] text-sm text-[var(--text-primary)]">Open schedule</button>
        </GlassCard>
      </div>
    </div>
  )
}
