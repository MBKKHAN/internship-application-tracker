
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { X } from 'lucide-react'
import type { ApiError } from '../api/client'
import type { Application, ApplicationCreate, ApplicationStatus } from '../api/types'
import { useWorkspace } from '../data/WorkspaceContext'

const ROLE_SUGGESTIONS = [
  // Software & IT
  'Software Engineer',
  'Software Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Mobile App Developer',
  'Web Developer',
  'IT Support Intern',
  'QA Intern',
  'Software Tester',
  'Cybersecurity Intern',
  'Network Engineer',
  'DevOps Engineer',
  'Cloud Engineer',
  'Database Administrator',
  'Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'AI Engineer',

  // Business & Management
  'Business Analyst Intern',
  'Operations Intern',
  'Project Management Intern',
  'Project Coordinator Intern',
  'Management Trainee',
  'Administrative Intern',

  // Finance & Accounting
  'Finance Intern',
  'Accounting Intern',
  'Audit Intern',
  'Banking Intern',
  'Investment Analyst Intern',
  'Tax Intern',

  // Marketing & Sales
  'Marketing Intern',
  'Digital Marketing Intern',
  'SEO Intern',
  'Social Media Marketing Intern',
  'Sales Intern',
  'Brand Management Intern',
  'Market Research Intern',

  // Human Resources
  'HR Intern',
  'Recruitment Intern',
  'Talent Acquisition Intern',
  'Training and Development Intern',

  // Design & Creative
  'Graphic Design Intern',
  'UI/UX Design Intern',
  'Product Design Intern',
  'Visual Design Intern',
  'Animation Intern',
  'Video Editing Intern',

  // Engineering
  'Electrical Engineering Intern',
  'Mechanical Engineering Intern',
  'Civil Engineering Intern',
  'Electronics Engineering Intern',
  'Chemical Engineering Intern',
  'Industrial Engineering Intern',
  'Mechatronics Engineering Intern',

  // Media & Communication
  'Content Writing Intern',
  'Journalism Intern',
  'Public Relations Intern',
  'Communications Intern',
  'Media Production Intern',
  'Copywriting Intern',

  // Education
  'Teaching Assistant Intern',
  'Education Intern',
  'Curriculum Development Intern',
  'Academic Research Intern',

  // Healthcare
  'Healthcare Administration Intern',
  'Public Health Intern',
  'Clinical Research Intern',
  'Medical Laboratory Intern',
  'Pharmacy Intern',

  // Supply Chain & Logistics
  'Supply Chain Intern',
  'Procurement Intern',
  'Logistics Intern',
  'Inventory Management Intern',
  'Warehouse Operations Intern',

  // Research
  'Research Assistant Intern',
  'Laboratory Research Intern',
  'Scientific Research Intern',
]

export function ApplicationModal({
  application,
  onClose,
}: {
  application: Application | null
  onClose: () => void
}) {
  const { companies, createApplication, updateApplication } = useWorkspace()

  const [role, setRole] = useState(application?.role ?? '')
  const [roleError, setRoleError] = useState<string | null>(null)
  const [roleSuggestionsOpen, setRoleSuggestionsOpen] = useState(false)
  const [companyId, setCompanyId] = useState(application?.company_id?.toString() ?? '')
  const [status, setStatus] = useState<ApplicationStatus>(application?.status ?? 'saved')
  const [location, setLocation] = useState(application?.location ?? '')
  const [salary, setSalary] = useState(application?.salary ?? '')
  const [link, setLink] = useState(application?.link ?? '')
  const [notes, setNotes] = useState(application?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredRoleSuggestions = useMemo(() => {
    const term = role.trim().toLowerCase()
    return ROLE_SUGGESTIONS
      .filter((suggestion) => !term || suggestion.toLowerCase().includes(term))
      .slice(0, 30)
  }, [role])

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  const handleRoleChange = (value: string) => {
    setRole(value)
    setRoleSuggestionsOpen(true)
    setRoleError(null)
    setError(null)
  }

  const selectRoleSuggestion = (suggestion: string) => {
    setRole(suggestion)
    setRoleSuggestionsOpen(false)
    setRoleError(null)
    setError(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setRoleError(null)

    const normalizedRole = role.trim()

    if (!normalizedRole) {
      setRoleError('Role is required.')
      return
    }

    if (!/[A-Za-z]/.test(normalizedRole)) {
      setRoleError('Role must contain letters. Numbers alone are not a valid role.')
      return
    }

    setSubmitting(true)

    try {
      const resolvedCompanyId = companyId ? Number(companyId) : null

      if (application) {
        await updateApplication(application.id, {
          role: normalizedRole,
          company_id: resolvedCompanyId,
          location: location || null,
          salary: salary ? Number(salary) : null,
          link: link || null,
          notes: notes || null,
        })
      } else {
        const payload: ApplicationCreate = {
          role: normalizedRole,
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
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#05070a]/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="application-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0"
        onClick={onClose}
        aria-label="Close application form"
      />

      <section className="relative h-full w-full max-w-[520px] overflow-y-auto border-l border-[var(--hairline)] bg-[#faf8f5] p-5 shadow-2xl md:p-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#78716c]">Application</p>
            <h2 id="application-modal-title" className="mt-1 text-xl font-semibold text-[#1e293b]">
              {application ? 'Edit application' : 'New application'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg border border-[#d4cdc1] bg-white text-[#475569]"
            aria-label="Close"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <form className="mt-7 space-y-5" onSubmit={submit}>
          <div className="block text-sm text-[var(--text-secondary)]">
            <label htmlFor="application-role">Role</label>
            <div
              className="relative mt-2"
              onBlur={(event) => {
                if (
                  !(event.relatedTarget instanceof Node)
                  || !event.currentTarget.contains(event.relatedTarget)
                ) {
                  setRoleSuggestionsOpen(false)
                }
              }}
            >
            <input
              id="application-role"
              required
              maxLength={200}
              autoComplete="off"
              value={role}
              onFocus={() => setRoleSuggestionsOpen(true)}
              onChange={(event) => handleRoleChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setRoleSuggestionsOpen(false)
                if (event.key === 'ArrowDown' && filteredRoleSuggestions.length > 0) {
                  event.preventDefault()
                  document.getElementById('application-role-option-0')?.focus()
                }
              }}
              aria-autocomplete="list"
              aria-expanded={roleSuggestionsOpen && filteredRoleSuggestions.length > 0}
              aria-controls="application-role-suggestions"
              aria-invalid={Boolean(roleError)}
              aria-describedby={roleError ? 'role-error' : 'role-help'}
              placeholder="Start typing a role title"
              className={`h-11 w-full rounded-lg border bg-white px-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${
                roleError ? 'border-rose-500' : 'border-[var(--hairline-strong)]'
              }`}
            />

            {roleSuggestionsOpen && filteredRoleSuggestions.length > 0 && (
              <ul
                id="application-role-suggestions"
                role="listbox"
                className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-[var(--hairline-strong)] bg-white/95 p-1 shadow-xl backdrop-blur-xl"
              >
                {filteredRoleSuggestions.map((suggestion, index) => (
                  <li key={suggestion} role="presentation">
                    <button
                      id={`application-role-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => selectRoleSuggestion(suggestion)}
                      className="w-full rounded-md px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[#fbf6ee]"
                    >
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            </div>

            <span id="role-help" className="mt-1.5 block text-xs text-[var(--text-muted)]">
              Choose a suggestion or enter your own role title.
            </span>

            {roleError && (
              <span id="role-error" role="alert" className="mt-1.5 block text-xs text-rose-600">
                {roleError}
              </span>
            )}
          </div>

          <label className="block text-sm text-[var(--text-secondary)]">
            Company
            <select
              value={companyId}
              onChange={(event) => setCompanyId(event.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]"
            >
              <option value="">No company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>

          {!application && (
            <label className="block text-sm text-[var(--text-secondary)]">
              Initial status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as ApplicationStatus)}
                className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]"
              >
                {(['saved', 'applied'] as ApplicationStatus[]).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-[var(--text-secondary)]">
              Location
              <input
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]"
              />
            </label>

            <label className="text-sm text-[var(--text-secondary)]">
              Salary
              <input
                type="number"
                min="0"
                step="0.01"
                value={salary}
                onChange={(event) => setSalary(event.target.value)}
                className="tabular mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]"
              />
            </label>
          </div>

          <label className="block text-sm text-[var(--text-secondary)]">
            Application link
            <input
              type="url"
              maxLength={500}
              value={link}
              onChange={(event) => setLink(event.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-sm text-[var(--text-secondary)]">
            Notes
            <textarea
              rows={4}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-2 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-3 text-[var(--text-primary)]"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-sm text-[#d5adb5]">
              {error}
            </p>
          )}

          <button
            disabled={submitting}
            type="submit"
            className="quiet-transition h-11 w-full rounded-lg border border-cyan-200/15 bg-cyan-200/[0.09] text-sm font-medium text-[var(--accent-cyan)] disabled:opacity-50"
          >
            {submitting ? 'Saving...' : application ? 'Save changes' : 'Create application'}
          </button>
        </form>
      </section>
    </div>
  )
}
