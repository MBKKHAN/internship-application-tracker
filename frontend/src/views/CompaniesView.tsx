import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Building2, Plus, X } from 'lucide-react'
import type { ApiError } from '../api/client'
import type { CompanyCreate, CompanyProfile } from '../api/types'
import { GlassCard, StatusBadge } from '../components/primitives'
import type { StatusTone } from '../components/primitives'
import { useWorkspace } from '../data/WorkspaceContext'

export function CompaniesView() {
  const { companies, applications, loading, error, createCompany, updateCompany } = useWorkspace()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CompanyProfile | null>(null)
  const [name, setName] = useState('')
  const [website, setWebsite] = useState('')
  const [location, setLocation] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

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
    setEditing(null)
    setName('')
    setWebsite('')
    setLocation('')
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (company: CompanyProfile) => {
    setEditing(company)
    setName(company.name)
    setWebsite(company.website ?? '')
    setLocation(company.location ?? '')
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
      if (editing) await updateCompany(editing.id, payload)
      else await createCompany(payload)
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
          const activeCount = tracked.filter((application) => ['applied', 'assessment', 'interview', 'offer'].includes(application.status)).length
          return (
            <button type="button" key={company.id} onClick={() => setSelectedId(company.id)} className="text-left">
              <GlassCard className="quiet-transition h-full p-5 hover:border-cyan-300/20">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--hairline)] bg-white/[0.03] text-[var(--accent-periwinkle)]">
                  <Building2 size={18} aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-base font-semibold">{company.name}</h3>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{company.location ?? 'Location not set'}</p>
                <div className="tabular mt-5 flex items-center justify-between border-t border-[var(--hairline)] pt-4 text-xs text-[var(--text-secondary)]">
                  <span>{tracked.length} tracked</span>
                  <span>{activeCount} active</span>
                </div>
              </GlassCard>
            </button>
          )
        })}
        {!loading && filtered.length === 0 && <p className="text-sm text-[var(--text-muted)]">No company profiles match your search.</p>}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#05070a]/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="company-form-title">
          <button type="button" className="absolute inset-0" onClick={() => setFormOpen(false)} aria-label="Close company form" />
          <section className="relative h-full w-full max-w-[480px] border-l border-[var(--hairline)] bg-[#101620]/95 p-5 shadow-2xl backdrop-blur-2xl md:p-7">
            <div className="flex items-center justify-between">
              <h2 id="company-form-title" className="text-xl font-semibold">{editing ? 'Edit company' : 'New company'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)]" aria-label="Close"><X size={17} /></button>
            </div>
            <form onSubmit={submit} className="mt-7 space-y-5">
              <label className="block text-sm text-[var(--text-secondary)]">Name
                <input required minLength={1} maxLength={200} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3" />
              </label>
              <label className="block text-sm text-[var(--text-secondary)]">Website
                <input type="url" maxLength={500} value={website} onChange={(event) => setWebsite(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3" />
              </label>
              <label className="block text-sm text-[var(--text-secondary)]">Location
                <input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline)] bg-white/[0.025] px-3" />
              </label>
              {formError && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-sm text-[#d5adb5]">{formError}</p>}
              <button disabled={submitting} type="submit" className="quiet-transition h-11 w-full rounded-lg border border-cyan-200/15 bg-cyan-200/[0.09] text-sm font-medium text-[var(--accent-cyan)] disabled:opacity-50">
                {submitting ? 'Saving...' : editing ? 'Save changes' : 'Create company'}
              </button>
            </form>
          </section>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#05070a]/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="company-detail-title">
          <button type="button" className="absolute inset-0" onClick={() => setSelectedId(null)} aria-label="Close company details" />
          <section className="relative h-full w-full max-w-[520px] overflow-y-auto border-l border-[var(--hairline)] bg-[#101620]/95 p-5 shadow-2xl backdrop-blur-2xl md:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">Company profile</p>
                <h2 id="company-detail-title" className="mt-2 text-xl font-semibold">{selected.name}</h2>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => openEdit(selected)} className="h-9 rounded-lg border border-[var(--hairline)] px-3 text-xs text-[var(--accent-cyan)]">Edit</button>
                <button type="button" onClick={() => setSelectedId(null)} className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hairline)]" aria-label="Close"><X size={17} /></button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <GlassCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Tracked</p><p className="tabular mt-2 text-2xl font-semibold">{companyApplications.length}</p></GlassCard>
              <GlassCard className="p-4"><p className="text-xs text-[var(--text-muted)]">Active</p><p className="tabular mt-2 text-2xl font-semibold">{companyApplications.filter((item) => ['applied', 'assessment', 'interview', 'offer'].includes(item.status)).length}</p></GlassCard>
            </div>

            <div className="mt-5 space-y-2 border-y border-[var(--hairline)] py-5 text-sm">
              <p><span className="text-[var(--text-muted)]">Location:</span> <span className="ml-2">{selected.location ?? 'Not set'}</span></p>
              <p><span className="text-[var(--text-muted)]">Website:</span> {selected.website ? <a className="ml-2 text-[var(--accent-cyan)]" href={selected.website} target="_blank" rel="noreferrer">{selected.website}</a> : <span className="ml-2">Not set</span>}</p>
            </div>

            <h3 className="mt-6 text-sm font-semibold">Applications</h3>
            <div className="mt-3 space-y-2">
              {companyApplications.map((application) => (
                <div key={application.id} className="rounded-xl border border-[var(--hairline)] bg-white/[0.025] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{application.role}</p>
                      {application.location && <p className="mt-1 text-xs text-[var(--text-muted)]">{application.location}</p>}
                    </div>
                    <StatusBadge status={application.status as StatusTone} />
                  </div>
                  {application.notes && <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">{application.notes}</p>}
                </div>
              ))}
              {companyApplications.length === 0 && <p className="py-5 text-sm text-[var(--text-muted)]">No applications are tracked for this company.</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
