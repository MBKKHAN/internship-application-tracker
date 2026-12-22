
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Save, Search, X } from 'lucide-react'
import type { ApiError } from '../api/client'
import { workflowApi } from '../api/workflows'
import type {
  ApprovalStatus,
  CompanyProfileInput,
  EmployerCompanyProfile,
  StudentProfile,
  StudentProfileUpdate,
} from '../api/types'
import { GlassCard } from '../components/primitives'
import { useAuth } from '../auth/AuthContext'
import { useAsyncResource } from '../data/useAsyncResource'

const INDUSTRIES = [
  'Information Technology',
  'Software Development',
  'Telecommunications',
  'Banking and Finance',
  'Healthcare',
  'Education',
  'Engineering',
  'Manufacturing',
  'E-commerce and Retail',
  'Marketing and Advertising',
  'Consulting',
  'Construction and Real Estate',
  'Media and Entertainment',
  'Transportation and Logistics',
  'Other',
]

const LOCATIONS = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Hyderabad',
  'Sialkot',
  'Gujranwala',
  'Bahawalpur',
  'Abbottabad',
  'Remote',
  'Other',
]

const CURATED_SKILLS = [
  'Python', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'FastAPI', 'Java',
  'C++', 'C#', 'SQL', 'PostgreSQL', 'Docker', 'AWS', 'Linux', 'Git',
  'Machine Learning', 'Data Analysis', 'Data Science', 'UI/UX Design',
  'Project Management', 'Communication', 'Flutter', 'DevOps', 'Azure',
  'Google Cloud', 'Kubernetes', 'REST APIs', 'Cybersecurity', 'Power BI',
]

const QUICK_SKILLS = [
  'Python', 'JavaScript', 'React', 'FastAPI', 'SQL', 'Git', 'Communication',
]

function normalizeSkill(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, ' ')
  const exact = CURATED_SKILLS.find((skill) => skill.toLowerCase() === trimmed.toLowerCase())
  if (exact) return exact
  return trimmed
    .split(' ')
    .map((word) => word.length <= 3
      ? word.toUpperCase()
      : `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join(' ')
}

function validateSkill(value: string): string | null {
  const skill = value.trim()
  if (skill.length < 2 || skill.length > 32) return 'Skills must contain 2–32 characters.'
  if (!/^[A-Za-z0-9.+#/ -]+$/.test(skill)) return 'Use only letters, numbers, spaces, and . + # / -.'
  if (/^(.+)\1{3,}$/i.test(skill) || /(.)\1{4,}/i.test(skill)) return 'That skill looks like repeated keyboard-mash text.'
  const standardTechPattern = /^(C\+\+|C#|F#|\.NET|Node\.?js|REST(?:\s+APIs?)?|API|SQL|AWS|GCP|UI|UX|QA|Git|DevOps|Linux|HTTP[S]?|iOS|AI|ML|IoT|JavaScript|TypeScript)$/i
  if (!/[aeiouy]/i.test(skill) && !standardTechPattern.test(skill)) return 'Enter a recognizable skill name.'
  return null
}

function SkillTagPicker({
  skills,
  onChange,
}: {
  skills: string[]
  onChange: (skills: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const closeDropdown = () => {
    setOpen(false)
    searchInputRef.current?.blur()
  }

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDropdown()
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const suggestions = useMemo(() => {
    const term = query.trim().toLowerCase()
    return CURATED_SKILLS
      .filter((skill) => !skills.some((selected) => selected.toLowerCase() === skill.toLowerCase()))
      .filter((skill) => !term || skill.toLowerCase().includes(term))
      .slice(0, 20)
  }, [query, skills])

  const addSkill = (raw: string) => {
    const normalized = normalizeSkill(raw)
    const validationError = validateSkill(normalized)
    if (validationError) {
      setError(validationError)
      return
    }
    if (skills.some((skill) => skill.toLowerCase() === normalized.toLowerCase())) {
      setError('That skill is already selected.')
      return
    }
    if (skills.length >= 15) {
      setError('A maximum of 15 skills is allowed.')
      return
    }
    onChange([...skills, normalized])
    setQuery('')
    setError(null)
    closeDropdown()
  }

  const removeSkill = (skill: string) => {
    onChange(skills.filter((item) => item !== skill))
    setError(null)
  }

  return (
    <div ref={pickerRef} className="mt-2">
      <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2">
        {skills.map((skill) => (
          <span key={skill.toLowerCase()} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-800/20 bg-emerald-800/[0.06] px-2.5 py-1 text-xs font-medium text-[var(--accent-emerald)]">
            {skill}
            <button type="button" onClick={() => removeSkill(skill)} className="grid h-4 w-4 place-items-center rounded-full hover:bg-emerald-800/10" aria-label={`Remove ${skill}`}>
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}
        <div className="relative min-w-[180px] flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            ref={searchInputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault()
                if (query.trim()) addSkill(query)
              }
              if (event.key === 'Escape') closeDropdown()
            }}
            placeholder="Search or add a skill"
            className="h-8 w-full rounded-md border-0 bg-transparent pl-7 pr-2 text-sm text-[var(--text-primary)] outline-none"
          />
          {open && (
            <div className="absolute left-0 top-10 z-30 max-h-48 w-full min-w-[260px] overflow-y-auto rounded-lg border border-[var(--hairline-strong)] bg-white p-1.5 shadow-xl">
              <div className="sticky top-0 z-10 mb-1 flex justify-end bg-white">
                <button type="button" onClick={closeDropdown} className="grid h-7 w-7 place-items-center rounded-md text-xs text-[var(--text-muted)] hover:bg-slate-100" aria-label="Close skill suggestions">
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              {suggestions.map((skill) => (
                <button type="button" key={skill} onClick={() => addSkill(skill)} className="block w-full rounded-md px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--surface-hover)]">
                  {skill}
                </button>
              ))}
              {suggestions.length === 0 && <p className="px-3 py-2 text-xs text-[var(--text-muted)]">No matching curated skills</p>}
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {QUICK_SKILLS.filter((skill) => !skills.some((selected) => selected.toLowerCase() === skill.toLowerCase())).slice(0, 7).map((skill) => (
          <button type="button" key={skill} onClick={() => addSkill(skill)} className="rounded-full border border-[var(--hairline)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-emerald-800/20 hover:text-[var(--accent-emerald)]">
            + {skill}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-[var(--accent-rose)]">{error}</p>}
      {!error && <p className="mt-2 text-[11px] text-[var(--text-muted)]">Up to 15 skills. Press Enter or comma to add a custom skill.</p>}
    </div>
  )
}

const approvalStyles: Record<ApprovalStatus, string> = {
  PENDING: 'border-amber-700/20 bg-amber-700/[0.06] text-[var(--accent-amber)]',
  APPROVED: 'border-emerald-800/20 bg-emerald-800/[0.06] text-[var(--accent-emerald)]',
  REJECTED: 'border-rose-800/20 bg-rose-800/[0.05] text-[var(--accent-rose)]',
}

function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide ${approvalStyles[status]}`}>
      {status}
    </span>
  )
}

function Feedback({ error, success }: { error: string | null; success?: string | null }) {
  if (error) return <p role="alert" className="rounded-lg border border-rose-800/20 bg-rose-50 px-3 py-2 text-sm text-[var(--accent-rose)]">{error}</p>
  if (success) return <p role="status" className="rounded-lg border border-emerald-800/20 bg-emerald-50 px-3 py-2 text-sm text-[var(--accent-emerald)]">{success}</p>
  return null
}

const emptyStudentProfile: StudentProfile = {
  user_id: 0,
  university_id: null,
  department: null,
  graduation_year: null,
  skills_json: [],
  cv_summary: null,
  portfolio_url: null,
  created_at: '',
  updated_at: '',
}

function StudentProfileForm() {
  const load = useCallback(async () => {
    try {
      return await workflowApi.getStudentProfile()
    } catch (caught) {
      if (typeof caught === 'object' && caught !== null && 'status' in caught && caught.status === 404) {
        return emptyStudentProfile
      }
      throw caught
    }
  }, [])

  const resource = useAsyncResource(load)
  const [form, setForm] = useState<StudentProfile>(emptyStudentProfile)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (resource.data) {
      const validLegacySkills = resource.data.skills_json
        .map(normalizeSkill)
        .filter((skill) => validateSkill(skill) === null)
        .filter((skill, index, skills) => skills.findIndex((item) => item.toLowerCase() === skill.toLowerCase()) === index)
        .slice(0, 15)
      setForm({ ...resource.data, skills_json: validLegacySkills })
    }
  }, [resource.data])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    resource.setError(null)
    setSuccess(null)

    const payload: StudentProfileUpdate = {
      university_id: form.university_id,
      department: form.department,
      graduation_year: form.graduation_year,
      skills_json: form.skills_json
        .map(normalizeSkill)
        .filter((skill) => validateSkill(skill) === null)
        .filter((skill, index, skills) => skills.findIndex((item) => item.toLowerCase() === skill.toLowerCase()) === index)
        .slice(0, 15),
      cv_summary: form.cv_summary,
      portfolio_url: form.portfolio_url,
    }

    try {
      const saved = await workflowApi.saveStudentProfile(payload)
      resource.setData(saved)
      setSuccess('Student profile saved.')
    } catch (caught) {
      resource.setError((caught as ApiError).detail ?? 'Profile could not be saved')
    } finally {
      setSaving(false)
    }
  }

  const setField = <K extends keyof StudentProfile>(key: K, value: StudentProfile[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-[var(--text-secondary)]">Student workspace</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Your profile</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
          Keep your current academic and portfolio details up to date.
        </p>
      </header>

      <p className="rounded-xl border border-amber-700/20 bg-amber-700/[0.045] px-4 py-3 text-sm leading-6 text-[var(--accent-amber)]">
        Profile edits never change a CV snapshot already frozen on an application (BR02).
      </p>

      <GlassCard className="p-5 md:p-7">
        {resource.loading && !resource.data ? (
          <p className="text-sm text-[var(--text-muted)]">Loading profile…</p>
        ) : (
          <form onSubmit={submit} className="grid gap-5 md:grid-cols-2">
            <label className="text-sm text-[var(--text-secondary)]">University ID
              <input value={form.university_id ?? ''} maxLength={80} onChange={(event) => setField('university_id', event.target.value || null)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
            </label>
            <label className="text-sm text-[var(--text-secondary)]">Department
              <input value={form.department ?? ''} maxLength={200} onChange={(event) => setField('department', event.target.value || null)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
            </label>
            <label className="text-sm text-[var(--text-secondary)]">Graduation year
              <input type="number" min={1900} max={2200} value={form.graduation_year ?? ''} onChange={(event) => setField('graduation_year', event.target.value ? Number(event.target.value) : null)} className="tabular mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
            </label>
            <label className="text-sm text-[var(--text-secondary)]">Portfolio URL
              <input type="url" value={form.portfolio_url ?? ''} onChange={(event) => setField('portfolio_url', event.target.value || null)} className="mt-2 h-11 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
            </label>
            <div className="text-sm text-[var(--text-secondary)] md:col-span-2">
              <span>Skills</span>
              <SkillTagPicker skills={form.skills_json} onChange={(skills) => setField('skills_json', skills)} />
            </div>
            <label className="text-sm text-[var(--text-secondary)] md:col-span-2">CV summary
              <textarea rows={4} maxLength={5000} value={form.cv_summary ?? ''} onChange={(event) => setField('cv_summary', event.target.value || null)} className="mt-2 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2.5 text-[var(--text-primary)]" />
            </label>
            <div className="space-y-3 md:col-span-2">
              <Feedback error={resource.error} success={success} />
              <button type="submit" disabled={saving || resource.loading} className="quiet-transition flex h-11 items-center gap-2 rounded-lg border border-amber-800/20 bg-amber-800/[0.06] px-4 text-sm font-medium text-[var(--accent-amber)] disabled:opacity-50">
                <Save size={16} aria-hidden="true" />{saving ? 'Saving…' : 'Save student profile'}
              </button>
            </div>
          </form>
        )}
      </GlassCard>
    </section>
  )
}

function CompanyProfileForm({
  initial,
  onCancel,
  onSave,
}: {
  initial: EmployerCompanyProfile | null
  onCancel: () => void
  onSave: (payload: CompanyProfileInput) => Promise<void>
}) {
  const [companyName, setCompanyName] = useState(initial?.company_name ?? '')
  const [industry, setIndustry] = useState(initial?.industry ?? '')
  const [customIndustry, setCustomIndustry] = useState(
    initial?.industry && !INDUSTRIES.includes(initial.industry) ? initial.industry : '',
  )
  const [website, setWebsite] = useState(initial?.website ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [customLocation, setCustomLocation] = useState(
    initial?.location && !LOCATIONS.includes(initial.location) ? initial.location : '',
  )
  const [description, setDescription] = useState(initial?.description ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedIndustry = INDUSTRIES.includes(industry) ? industry : industry ? 'Other' : ''
  const selectedLocation = LOCATIONS.includes(location) ? location : location ? 'Other' : ''

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    const finalIndustry = industry === 'Other' ? customIndustry.trim() : industry.trim()
    const finalLocation = location === 'Other' ? customLocation.trim() : location.trim()

    if (!finalIndustry) {
      setError('Please select an industry or enter a custom industry.')
      return
    }

    if (!website.trim()) {
      setError('Website is required.')
      return
    }

    if (!finalLocation) {
      setError('Please select a location or enter a custom location.')
      return
    }

    if (!description.trim()) {
      setError('Company description is required.')
      return
    }

    setSaving(true)

    try {
      await onSave({
        company_name: companyName.trim(),
        industry: finalIndustry,
        website: website.trim(),
        location: finalLocation,
        description: description.trim(),
      })
    } catch (caught) {
      setError((caught as ApiError).detail ?? 'Company profile could not be saved')
    } finally {
      setSaving(false)
    }
  }

  const fieldClass = 'mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]'

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-[var(--hairline)] bg-[#fcfbf8] p-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm text-[var(--text-secondary)]">Company name
          <input required minLength={1} maxLength={200} value={companyName} onChange={(event) => setCompanyName(event.target.value)} className={fieldClass} />
        </label>

        <label className="text-sm text-[var(--text-secondary)]">Industry
          <select
            required
            value={selectedIndustry}
            onChange={(event) => {
              setIndustry(event.target.value)
              if (event.target.value !== 'Other') setCustomIndustry('')
            }}
            className={fieldClass}
          >
            <option value="">Select an industry</option>
            {INDUSTRIES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        {industry === 'Other' && (
          <label className="text-sm text-[var(--text-secondary)] md:col-span-2">
            Enter your industry
            <input required maxLength={150} value={customIndustry} onChange={(event) => setCustomIndustry(event.target.value)} placeholder="Enter your company's industry" className={fieldClass} />
          </label>
        )}

        <label className="text-sm text-[var(--text-secondary)]">Website
          <input required type="url" maxLength={500} value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://example.com" className={fieldClass} />
        </label>

        <label className="text-sm text-[var(--text-secondary)]">Location
          <select
            required
            value={selectedLocation}
            onChange={(event) => {
              setLocation(event.target.value)
              if (event.target.value !== 'Other') setCustomLocation('')
            }}
            className={fieldClass}
          >
            <option value="">Select a location</option>
            {LOCATIONS.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        {location === 'Other' && (
          <label className="text-sm text-[var(--text-secondary)] md:col-span-2">
            Enter your location
            <input
              required
              minLength={1}
              maxLength={200}
              value={customLocation}
              onChange={(event) => setCustomLocation(event.target.value)}
              placeholder="Enter city or location"
              className={fieldClass}
            />
          </label>
        )}

        <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Description
          <textarea required minLength={1} maxLength={5000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe your company, its work and the services it provides." className="mt-2 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-[var(--text-primary)]" />
        </label>
      </div>

      {error && <p role="alert" className="text-sm text-[var(--accent-rose)]">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="h-10 rounded-lg border border-amber-800/20 bg-amber-800/[0.06] px-4 text-sm text-[var(--accent-amber)] disabled:opacity-50">
          {saving ? 'Saving…' : initial ? 'Save changes' : 'Create company'}
        </button>
        <button type="button" onClick={onCancel} className="h-10 rounded-lg border border-[var(--hairline)] px-4 text-sm text-[var(--text-secondary)]">
          Cancel
        </button>
      </div>
    </form>
  )
}

function EmployerProfiles() {
  const load = useCallback(() => workflowApi.getCompanies(), [])
  const resource = useAsyncResource(load)
  const [editing, setEditing] = useState<EmployerCompanyProfile | null | undefined>(undefined)
  const [success, setSuccess] = useState<string | null>(null)

  const save = async (payload: CompanyProfileInput) => {
    const saved = editing
      ? await workflowApi.updateCompany(editing.id, payload)
      : await workflowApi.createCompany(payload)

    resource.setData((current) => {
      const profiles = current ?? []
      return editing
        ? profiles.map((profile) => profile.id === saved.id ? saved : profile)
        : [saved, ...profiles]
    })

    setEditing(undefined)
    setSuccess('Company profile saved. Key detail changes return approved profiles to pending review.')
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--text-secondary)]">Employer workspace</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Company profiles</h2>
        </div>
        {editing === undefined && (
          <button type="button" onClick={() => { setSuccess(null); setEditing(null) }} className="flex h-10 items-center gap-2 rounded-lg border border-amber-800/20 bg-amber-800/[0.06] px-3.5 text-sm text-[var(--accent-amber)]">
            <Plus size={16} aria-hidden="true" /> Add company
          </button>
        )}
      </header>

      {success && <p role="status" className="text-sm text-[var(--accent-emerald)]">{success}</p>}
      {resource.error && <p role="alert" className="text-sm text-[var(--accent-rose)]">{resource.error}</p>}
      {resource.loading && !resource.data && <p className="text-sm text-[var(--text-muted)]">Loading company profiles…</p>}

      {editing !== undefined && (
        <GlassCard className="p-4 md:p-5">
          <CompanyProfileForm initial={editing} onCancel={() => setEditing(undefined)} onSave={save} />
        </GlassCard>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        {(resource.data ?? []).map((company) => (
          <GlassCard key={company.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">{company.company_name}</h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{company.industry ?? 'Industry not listed'} · {company.location ?? 'Location not listed'}</p>
              </div>
              <ApprovalBadge status={company.approval_status} />
            </div>
            {company.description && <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">{company.description}</p>}
            {company.review_notes && (
              <p className="mt-4 rounded-lg border border-[var(--hairline)] bg-[#f6f4ef] px-3 py-2.5 text-sm leading-6 text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">Review notes: </span>{company.review_notes}
              </p>
            )}
            {company.website && <a className="mt-3 inline-block text-sm text-[var(--accent-amber)] underline-offset-4 hover:underline" href={company.website} target="_blank" rel="noreferrer">{company.website}</a>}
            <button type="button" onClick={() => { setSuccess(null); setEditing(company) }} className="mt-4 h-9 rounded-lg border border-[var(--hairline-strong)] px-3 text-sm text-[var(--text-primary)]">Edit profile</button>
          </GlassCard>
        ))}
        {!resource.loading && resource.data?.length === 0 && (
          <GlassCard className="p-7 text-center text-sm text-[var(--text-secondary)] lg:col-span-2">No company profile yet. Create one to manage postings.</GlassCard>
        )}
      </div>
    </section>
  )
}

export function ProfilesView() {
  const { user } = useAuth()
  if (user?.role === 'STUDENT' || !user?.role) return <StudentProfileForm />
  if (user.role === 'EMPLOYER') return <EmployerProfiles />
  return (
    <GlassCard className="max-w-2xl p-6">
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--accent-amber)]">Placement officer</p>
      <h2 className="mt-2 text-xl font-semibold">Profile review access</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">Profile edits are limited to the owning student or employer. Company approval decisions remain in the officer review workflow.</p>
    </GlassCard>
  )
}
