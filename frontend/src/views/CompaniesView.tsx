import { useState } from 'react'
import { Building2, Plus } from 'lucide-react'
import { GlassCard } from '../components/primitives'
import { useWorkspace } from '../data/WorkspaceContext'

export function CompaniesView() {
  const { companies, applications, loading, error, findCompanies } = useWorkspace()
  const [search, setSearch] = useState('')
  const [searching, setSearching] = useState(false)

  const runSearch = async (value: string) => {
    setSearch(value)
    setSearching(true)
    try {
      await findCompanies(value)
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><p className="text-sm text-[var(--text-secondary)]">Directory</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Company profiles</h2></div>
        <button type="button" onClick={() => document.querySelector<HTMLInputElement>('[aria-label="Company search"]')?.focus()} className="quiet-transition flex h-10 items-center gap-2 rounded-lg border border-[var(--hairline-strong)] bg-white/[0.035] px-3.5 text-sm"><Plus size={16} aria-hidden="true" /> Find company</button>
      </div>
      <input aria-label="Company search" value={search} onChange={(event) => void runSearch(event.target.value)} placeholder="Search company profiles" className="h-10 w-full max-w-sm rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-sm" />
      {error && <p role="alert" className="text-sm text-[#d5adb5]">{error}</p>}
      {loading || searching ? <p className="text-sm text-[var(--text-muted)]">Loading companies...</p> : null}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {companies.map((company) => (
          <GlassCard key={company.name} className="p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--hairline)] bg-white/[0.03] text-[var(--accent-periwinkle)]"><Building2 size={18} aria-hidden="true" /></div>
            <h3 className="mt-5 text-base font-semibold">{company.name}</h3>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{company.location}</p>
            <p className="tabular mt-5 border-t border-[var(--hairline)] pt-4 text-xs text-[var(--text-secondary)]">
              {applications.filter((application) => application.company_id === company.id).length} active applications
            </p>
          </GlassCard>
        ))}
      </div>
    </div>
  )
}
