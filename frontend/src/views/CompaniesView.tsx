import { Building2, Plus } from 'lucide-react'
import { GlassCard } from '../components/primitives'

const companies = [
  { name: 'Northstar Labs', location: 'Remote', applications: 3 },
  { name: 'Cinder Works', location: 'Karachi', applications: 2 },
  { name: 'Helio Systems', location: 'Dubai', applications: 1 },
]

export function CompaniesView() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><p className="text-sm text-[var(--text-secondary)]">Directory</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Company profiles</h2></div>
        <button type="button" className="quiet-transition flex h-10 items-center gap-2 rounded-lg border border-[var(--hairline-strong)] bg-white/[0.035] px-3.5 text-sm"><Plus size={16} aria-hidden="true" /> New company</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {companies.map((company) => (
          <GlassCard key={company.name} className="p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--hairline)] bg-white/[0.03] text-[var(--accent-periwinkle)]"><Building2 size={18} aria-hidden="true" /></div>
            <h3 className="mt-5 text-base font-semibold">{company.name}</h3>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{company.location}</p>
            <p className="tabular mt-5 border-t border-[var(--hairline)] pt-4 text-xs text-[var(--text-secondary)]">{company.applications} active applications</p>
          </GlassCard>
        ))}
      </div>
    </div>
  )
}
