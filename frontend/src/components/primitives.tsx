import type { ReactNode } from 'react'

export function GlassCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`glass-panel quiet-transition rounded-[18px] ${className}`}>{children}</section>
}

export type StatusTone = 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected' | 'withdrawn'

const toneClasses: Record<StatusTone, string> = {
  saved: 'border-[var(--hairline-strong)] bg-white/[0.035] text-[var(--text-secondary)]',
  applied: 'border-cyan-300/20 bg-cyan-300/[0.08] text-[var(--accent-cyan)]',
  assessment: 'border-violet-300/20 bg-violet-300/[0.08] text-[var(--accent-periwinkle)]',
  interview: 'border-teal-300/20 bg-teal-300/[0.08] text-[var(--accent-teal)]',
  offer: 'border-emerald-300/20 bg-emerald-300/[0.08] text-[#9dd5bd]',
  rejected: 'border-rose-300/20 bg-rose-300/[0.07] text-[#c9a1aa]',
  withdrawn: 'border-slate-300/15 bg-slate-300/[0.06] text-[#8f9aaa]',
}

export function StatusBadge({ status }: { status: StatusTone }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize ${toneClasses[status]}`}>
      {status}
    </span>
  )
}

export function MetricTile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <GlassCard className="p-5 md:p-6">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">{label}</p>
      <p className="tabular mt-3 text-3xl font-semibold tracking-tight text-[var(--text-primary)]">{value}</p>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">{detail}</p>
    </GlassCard>
  )
}
