import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { X } from 'lucide-react'
import type { ApiError } from '../api/client'
import type { Application, ApplicationCreate, ApplicationStatus } from '../api/types'
import { useWorkspace } from '../data/WorkspaceContext'

export function ApplicationModal({
  application,
  onClose,
}: {
  application: Application | null
  onClose: () => void
}) {
  const { companies, createApplication, updateApplication, createCompany } = useWorkspace()
  const [role, setRole] = useState(application?.role ?? '')
  const [companyId, setCompanyId] = useState(application?.company_id?.toString() ?? '')
  const [status, setStatus] = useState<ApplicationStatus>(application?.status ?? 'saved')
  const [location, setLocation] = useState(application?.location ?? '')
  const [salary, setSalary] = useState(application?.salary ?? '')
  const [link, setLink] = useState(application?.link ?? '')
  const [notes, setNotes] = useState(application?.notes ?? '')
  const [newCompanyName, setNewCompanyName] = useState('')
  const [newCompanyLocation, setNewCompanyLocation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      let resolvedCompanyId = companyId ? Number(companyId) : null
      if (newCompanyName.trim()) {
        const company = await createCompany({
          name: newCompanyName.trim(),
          location: newCompanyLocation.trim() || null,
          website: null,
        })
        resolvedCompanyId = company.id
      }
      if (application) {
        await updateApplication(application.id, {
          role,
          company_id: resolvedCompanyId,
          location: location || null,
          salary: salary ? Number(salary) : null,
          link: link || null,
          notes: notes || null,
        })
      } else {
        const payload: ApplicationCreate = {
          role,
          company_id: resolvedCompanyId,
          status,
          location: location || null,
          salary: salary ? Number(salary) : null,
          link: link || null,
          notes: notes || null,
        }
        await createApplication(payload)
      }
      onClose()
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Could not save the application')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#05070a]/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="application-modal-title">
      <button type="button" className="absolute inset-0" onClick={onClose} aria-label="Close application form" />
      <section className="relative h-full w-full max-w-[520px] overflow-y-auto border-l border-[var(--hairline)] bg-[#faf8f5] p-5 shadow-2xl md:p-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#78716c]">Application</p>
            <h2 id="application-modal-title" className="mt-1 text-xl font-semibold text-[#1e293b]">{application ? 'Edit application' : 'New application'}</h2>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg border border-[#d4cdc1] bg-white text-[#475569]" aria-label="Close"><X size={17} aria-hidden="true" /></button>
        </div>

        <form className="mt-7 space-y-5" onSubmit={submit}>
          <label className="block text-sm text-[var(--text-secondary)]">Role
            <input required maxLength={200} value={role} onChange={(event) => setRole(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)]" />
          </label>
          <label className="block text-sm text-[var(--text-secondary)]">Company
            <select value={companyId} onChange={(event) => setCompanyId(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]">
              <option value="">No company</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
            </select>
          </label>
          <div className="rounded-xl border border-[var(--hairline-strong)] bg-white p-4">
            <p className="text-xs text-[var(--text-muted)]">Or create a company</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input aria-label="New company name" placeholder="Company name" value={newCompanyName} onChange={(event) => setNewCompanyName(event.target.value)} className="h-10 rounded-lg border border-[var(--hairline-strong)] bg-[#faf8f5] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]" />
              <input aria-label="New company location" placeholder="Location" value={newCompanyLocation} onChange={(event) => setNewCompanyLocation(event.target.value)} className="h-10 rounded-lg border border-[var(--hairline-strong)] bg-[#faf8f5] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]" />
            </div>
          </div>
          {!application && (
            <label className="block text-sm text-[var(--text-secondary)]">Initial status
              <select value={status} onChange={(event) => setStatus(event.target.value as ApplicationStatus)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]">
                {(['saved', 'applied'] as ApplicationStatus[]).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-[var(--text-secondary)]">Location
              <input value={location} onChange={(event) => setLocation(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
            </label>
            <label className="text-sm text-[var(--text-secondary)]">Salary
              <input type="number" min="0" step="0.01" value={salary} onChange={(event) => setSalary(event.target.value)} className="tabular mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
            </label>
          </div>
          <label className="block text-sm text-[var(--text-secondary)]">Application link
            <input type="url" maxLength={500} value={link} onChange={(event) => setLink(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
          </label>
          <label className="block text-sm text-[var(--text-secondary)]">Notes
            <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-2 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-3 text-[var(--text-primary)]" />
          </label>
          {error && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-sm text-[#d5adb5]">{error}</p>}
          <button disabled={submitting} type="submit" className="quiet-transition h-11 w-full rounded-lg border border-cyan-200/15 bg-cyan-200/[0.09] text-sm font-medium text-[var(--accent-cyan)] disabled:opacity-50">
            {submitting ? 'Saving...' : application ? 'Save changes' : 'Create application'}
          </button>
        </form>
      </section>
    </div>
  )
}
