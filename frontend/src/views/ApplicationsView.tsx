import { Plus } from 'lucide-react'
import { GlassCard, StatusBadge } from '../components/primitives'

const applications = [
  { company: 'Northstar Labs', role: 'Backend Intern', status: 'interview' as const, date: '06 Dec' },
  { company: 'Cinder Works', role: 'Product Intern', status: 'applied' as const, date: '04 Dec' },
  { company: 'Helio Systems', role: 'Data Intern', status: 'assessment' as const, date: '30 Nov' },
  { company: 'Aster Studio', role: 'Design Intern', status: 'saved' as const, date: '28 Nov' },
]

export function ApplicationsView() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><p className="text-sm text-[var(--text-secondary)]">All opportunities</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Applications</h2></div>
        <button type="button" className="quiet-transition flex h-10 items-center gap-2 rounded-lg border border-cyan-200/15 bg-cyan-200/[0.08] px-3.5 text-sm font-medium text-[var(--accent-cyan)]"><Plus size={16} aria-hidden="true" /> Add application</button>
      </div>
      <GlassCard className="overflow-hidden">
        <div className="grid grid-cols-[1.4fr_1fr_0.7fr_0.5fr] border-b border-[var(--hairline)] px-5 py-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] max-sm:hidden">
          <span>Company</span><span>Role</span><span>Status</span><span className="text-right">Updated</span>
        </div>
        {applications.map((application) => (
          <div key={application.company} className="grid gap-3 border-b border-[var(--hairline)] px-5 py-4 last:border-0 sm:grid-cols-[1.4fr_1fr_0.7fr_0.5fr] sm:items-center">
            <p className="text-sm font-medium">{application.company}</p>
            <p className="text-sm text-[var(--text-secondary)]">{application.role}</p>
            <div><StatusBadge status={application.status} /></div>
            <p className="tabular text-sm text-[var(--text-muted)] sm:text-right">{application.date}</p>
          </div>
        ))}
      </GlassCard>
    </div>
  )
}
