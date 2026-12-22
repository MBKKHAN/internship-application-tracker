
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Building2, Plus, X } from 'lucide-react'
import type { ApiError } from '../api/client'
import type { CompanyCreate, Posting } from '../api/types'
import { GlassCard, StatusBadge } from '../components/primitives'
import type { StatusTone } from '../components/primitives'
import { useWorkspace } from '../data/WorkspaceContext'
import { workflowApi } from '../api/workflows'
import { useAuth } from '../auth/AuthContext'

export function CompaniesView() {
  const { companies, applications, loading, error, createCompany } = useWorkspace()
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [website, setWebsite] = useState('')
  const [location, setLocation] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [postings, setPostings] = useState<Posting[]>([])

  useEffect(() => {
    let active = true

    const load = user?.role === 'EMPLOYER'
      ? workflowApi.getEmployerPostings()
      : workflowApi.getStudentPostings()

    load
      .then((items) => {
        if (active) setPostings(items)
      })
      .catch(() => {
        if (active) setPostings([])
      })

    return () => {
      active = false
    }
  }, [user?.role])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...companies]
      .filter((company) => !query
        || company.name.toLowerCase().includes(query)
        || (company.location ?? '').toLowerCase().includes(query))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [companies, search])

  const selected = companies.find((company) => company.id === selectedId) ?? null
  const companyApplications = selected
    ? applications.filter((application) => application.company_id === selected.id)
    : []

  const openCreate = () => {
    setName('')
    setWebsite('')
    setLocation('')
    setFormError(null)
    setFormOpen(true)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setFormError(null)

    const payload: CompanyCreate = {
      name: name.trim(),
      website: website.trim() || null,
      location: location.trim() || null,
    }

    try {
      await createCompany(payload)
      setFormOpen(false)
    } catch (caught) {
      setFormError((caught as ApiError).detail ?? 'Company could not be saved')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--text-secondary)]">Directory</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Company profiles</h2>
        </div>
        <button type="button" onClick={openCreate} className="quiet-transition flex h-10 items-center gap-2 rounded-lg border border-cyan-200/15 bg-cyan-200/[0.08] px-3.5 text-sm font-medium text-[var(--accent-cyan)]">
          <Plus size={16} aria-hidden="true" /> New company
        </button>
      </div>

      <input
        type="search"
        aria-label="Company search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search company or location"
        className="h-10 w-full max-w-sm rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3 text-sm"
      />

      {error && <p role="alert" className="text-sm text-[#d5adb5]">{error}</p>}
      {loading && <p className="text-sm text-[var(--text-muted)]">Loading companies...</p>}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((company) => {
          const tracked = applications.filter((application) => application.company_id === company.id)
          const activeCount = tracked.filter((application) =>
            ['applied', 'assessment', 'interview', 'offer'].includes(application.status),
          ).length
          const openCount = postings.filter((posting) =>
            posting.company_id === company.id
            && posting.is_open
            && posting.approval_status === 'APPROVED',
          ).length

          return (
            <button type="button" key={company.id} onClick={() => setSelectedId(company.id)} className="text-left">
              <GlassCard className="quiet-transition h-full p-5 hover:border-cyan-300/20">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--hairline)] bg-white/[0.03] text-[var(--accent-periwinkle)]">
                  <Building2 size={18} aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-base font-semibold">{company.name}</h3>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{company.location ?? 'Location not set'}</p>
                {openCount > 0 ? (
                  <span className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-800/20 bg-emerald-800/[0.06] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-emerald)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                    {openCount} open {openCount === 1 ? 'posting' : 'postings'}
                  </span>
                ) : (
                  <span className="mt-3 inline-flex rounded-full border border-[var(--hairline)] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                    No open postings
                  </span>
                )}
                <div className="tabular mt-5 flex items-center justify-between border-t border-[var(--hairline)] pt-4 text-xs text-[var(--text-secondary)]">
                  <span>{tracked.length} tracked</span>
                  <span>{activeCount} active</span>
                </div>
              </GlassCard>
            </button>
          )
        })}

        {!loading && filtered.length === 0 && (
          <p className="text-sm text-[var(--text-muted)]">No company profiles match your search.</p>
        )}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#05070a]/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="company-form-title">
          <button type="button" className="absolute inset-0" onClick={() => setFormOpen(false)} aria-label="Close company form" />
          <section className="relative h-full w-full max-w-[480px] border-l border-[var(--hairline)] bg-[#101620]/95 p-5 shadow-2xl backdrop-blur-2xl md:p-7">
            <div className="flex items-center justify-between">
              <h2 id="company-form-title" className="text-xl font-semibold text-white">New company</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)] text-slate-200" aria-label="Close">
                <X size={17} />
              </button>
            </div>
            <form onSubmit={submit} className="mt-7 space-y-5">
              <label className="block text-sm text-slate-300">Name
                <input required minLength={1} maxLength={200} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-[#1b2635] px-3 text-white" />
              </label>
              <label className="block text-sm text-slate-300">Website
                <input type="url" maxLength={500} value={website} onChange={(event) => setWebsite(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-[#1b2635] px-3 text-white" />
              </label>
              <label className="block text-sm text-slate-300">Location
                <input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-[#1b2635] px-3 text-white" />
              </label>
              {formError && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-sm text-[#fda4af]">{formError}</p>}
              <button disabled={submitting} type="submit" className="quiet-transition h-11 w-full rounded-lg border border-cyan-200/15 bg-cyan-200/[0.09] text-sm font-medium text-cyan-300 disabled:opacity-50">
                {submitting ? 'Saving...' : 'Create company'}
              </button>
            </form>
          </section>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#05070a]/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="company-detail-title">
          <button type="button" className="absolute inset-0" onClick={() => setSelectedId(null)} aria-label="Close company details" />

          <section className="relative h-full w-full max-w-[520px] overflow-y-auto border-l border-slate-700 bg-[#101620] p-5 text-slate-100 shadow-2xl md:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Company profile</p>
                <h2 id="company-detail-title" className="mt-2 text-xl font-semibold text-white">{selected.name}</h2>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-600 text-slate-200 hover:bg-white/10" aria-label="Close">
                <X size={17} />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-700 bg-[#1b2635] p-4">
                <p className="text-xs font-medium text-slate-300">Tracked</p>
                <p className="tabular mt-2 text-2xl font-semibold text-white">{companyApplications.length}</p>
              </div>
              <div className="rounded-xl border border-slate-700 bg-[#1b2635] p-4">
                <p className="text-xs font-medium text-slate-300">Active</p>
                <p className="tabular mt-2 text-2xl font-semibold text-white">
                  {companyApplications.filter((item) =>
                    ['applied', 'assessment', 'interview', 'offer'].includes(item.status),
                  ).length}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-y border-slate-700 py-5 text-sm">
              <p>
                <span className="text-slate-400">Location:</span>
                <span className="ml-2 text-slate-100">{selected.location ?? 'Not set'}</span>
              </p>
              <p>
                <span className="text-slate-400">Website:</span>
                {selected.website ? (
                  <a className="ml-2 break-all text-cyan-300 underline-offset-2 hover:underline" href={selected.website} target="_blank" rel="noreferrer">
                    {selected.website}
                  </a>
                ) : (
                  <span className="ml-2 text-slate-100">Not set</span>
                )}
              </p>
            </div>

            <h3 className="mt-6 text-sm font-semibold text-white">Applications</h3>
            <div className="mt-3 space-y-2">
              {companyApplications.map((application) => (
                <div key={application.id} className="rounded-xl border border-slate-700 bg-[#1b2635] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-white">{application.role}</p>
                      {application.location && (
                        <p className="mt-1 text-xs text-slate-300">{application.location}</p>
                      )}
                    </div>
                    <StatusBadge status={application.status as StatusTone} />
                  </div>
                  {application.notes && (
                    <p className="mt-3 text-sm leading-6 text-slate-300">{application.notes}</p>
                  )}
                </div>
              ))}

              {companyApplications.length === 0 && (
                <p className="py-5 text-sm text-slate-400">No applications are tracked for this company.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
