
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { workflowApi } from '../api/workflows'
import type {
  EmployerCompanyProfile,
  Posting,
  PostingInput,
  StudentProfileUpdate,
  UserRole,
} from '../api/types'
import { GlassCard } from '../components/primitives'
import { useAsyncResource } from '../data/useAsyncResource'
import { useAuth } from '../auth/AuthContext'
import { useWorkspace } from '../data/WorkspaceContext'

const statusClass: Record<Posting['approval_status'], string> = {
  DRAFT: 'border-[var(--hairline)] bg-white/[0.03] text-[var(--text-secondary)]',
  PENDING: 'border-amber-700/20 bg-amber-700/[0.06] text-[var(--accent-amber)]',
  APPROVED: 'border-emerald-800/20 bg-emerald-800/[0.06] text-[var(--accent-emerald)]',
  REJECTED: 'border-rose-800/20 bg-rose-800/[0.05] text-[var(--accent-rose)]',
  CLOSED: 'border-rose-800/20 bg-rose-800/[0.05] text-[var(--accent-rose)]',
}

type ApplyCvForm = {
  universityId: string
  department: string
  graduationYear: string
  skills: string[]
  cvSummary: string
  portfolioUrl: string
}

const emptyApplyCvForm: ApplyCvForm = {
  universityId: '',
  department: '',
  graduationYear: '',
  skills: [],
  cvSummary: '',
  portfolioUrl: '',
}

const maxResumeFileSize = 1.5 * 1024 * 1024

const CURATED_SKILLS = [
  'Python', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'FastAPI', 'Java',
  'C++', 'C#', 'SQL', 'PostgreSQL', 'Docker', 'AWS', 'Linux', 'Git',
  'Machine Learning', 'Data Analysis', 'Data Science', 'UI/UX Design',
  'Project Management', 'Communication', 'Flutter', 'DevOps', 'Azure',
  'Google Cloud', 'Kubernetes', 'REST APIs', 'Cybersecurity', 'Power BI',
]

const QUICK_SKILLS = ['Python', 'JavaScript', 'React', 'FastAPI', 'SQL', 'Git', 'Communication']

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

  return (
    <div ref={pickerRef} className="mt-1.5">
      <div className="flex min-h-10 flex-wrap items-center gap-2 rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2">
        {skills.map((skill) => (
          <span key={skill.toLowerCase()} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-800/20 bg-emerald-800/[0.06] px-2.5 py-1 text-xs font-medium text-[var(--accent-emerald)]">
            {skill}
            <button type="button" onClick={() => onChange(skills.filter((item) => item !== skill))} className="grid h-4 w-4 place-items-center rounded-full hover:bg-emerald-800/10" aria-label={`Remove ${skill}`}>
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
        {QUICK_SKILLS.filter((skill) => !skills.some((selected) => selected.toLowerCase() === skill.toLowerCase())).map((skill) => (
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

function formatError(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'detail' in error) {
    if (typeof error.detail === 'string') return error.detail
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

function isNotFoundError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'status' in error
    && error.status === 404
}

function readPdfDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('The selected PDF could not be read'))
        return
      }
      const separator = reader.result.indexOf(',')
      if (separator < 0) {
        reject(new Error('The selected PDF could not be read'))
        return
      }
      const base64 = reader.result.slice(separator + 1)
      resolve(`data:application/pdf;base64,${base64}`)
    }
    reader.onerror = () => reject(new Error('The selected PDF could not be read'))
    reader.readAsDataURL(file)
  })
}

function PostingStatusBadge({ status }: { status: Posting['approval_status'] }) {
  return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${statusClass[status]}`}>{status}</span>
}

function StudentPostings() {
  const load = useCallback(() => workflowApi.getStudentPostings(), [])
  const resource = useAsyncResource(load)
  const { user } = useAuth()
  const { createApplication } = useWorkspace()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [workMode, setWorkMode] = useState('')
  const [location, setLocation] = useState('')
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [selectedPostingForApply, setSelectedPostingForApply] = useState<Posting | null>(null)
  const [cvForm, setCvForm] = useState<ApplyCvForm>(emptyApplyCvForm)
  const [selectedCvFile, setSelectedCvFile] = useState<File | null>(null)
  const [coverNote, setCoverNote] = useState('')
  const [profileLoading, setProfileLoading] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const browseablePostings = useMemo(() => (
    (resource.data ?? []).filter((posting) => (
      posting.is_open
      && posting.approval_status === 'APPROVED'
    ))
  ), [resource.data])

  const categories = useMemo(() => (
    [...new Set(
      browseablePostings
        .map((posting) => posting.category?.trim())
        .filter((value): value is string => Boolean(value)),
    )].sort((a, b) => a.localeCompare(b))
  ), [browseablePostings])

  const locations = useMemo(() => (
    [...new Set(
      browseablePostings
        .map((posting) => posting.location?.trim())
        .filter((value): value is string => Boolean(value)),
    )].sort((a, b) => a.localeCompare(b))
  ), [browseablePostings])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return browseablePostings.filter((posting) => (
      (!term || `${posting.title} ${posting.company_name} ${posting.description}`.toLowerCase().includes(term))
      && (!category || posting.category?.toLowerCase().includes(category.toLowerCase()))
      && (!workMode || posting.work_mode?.toLowerCase().includes(workMode.toLowerCase()))
      && (!location || posting.location?.toLowerCase().includes(location.toLowerCase()))
    ))
  }, [browseablePostings, query, category, workMode, location])

  const savePosting = async (posting: Posting) => {
    setBusyId(posting.id)
    setMutationError(null)
    setNotice(null)
    try {
      await workflowApi.addSaved(posting.id)
      setNotice(`${posting.title} added to saved internships.`)
    } catch (caught) {
      setMutationError(formatError(caught, 'Posting could not be saved'))
    } finally {
      setBusyId(null)
    }
  }

  const openApplyModal = async (posting: Posting) => {
    setSelectedPostingForApply(posting)
    setCvForm(emptyApplyCvForm)
    setSelectedCvFile(null)
    setFileError(null)
    setCoverNote('')
    setMutationError(null)
    setNotice(null)
    setProfileLoading(true)
    try {
      const profile = await workflowApi.getStudentProfile()
      setCvForm({
        universityId: profile.university_id ?? '',
        department: profile.department ?? '',
        graduationYear: profile.graduation_year == null ? '' : String(profile.graduation_year),
        skills: profile.skills_json
          .map(normalizeSkill)
          .filter((skill) => validateSkill(skill) === null)
          .filter((skill, index, skills) => skills.findIndex((item) => item.toLowerCase() === skill.toLowerCase()) === index)
          .slice(0, 15),
        cvSummary: profile.cv_summary ?? '',
        portfolioUrl: profile.portfolio_url ?? '',
      })
    } catch (caught) {
      if (isNotFoundError(caught)) {
        setCvForm(emptyApplyCvForm)
      } else {
        setMutationError(formatError(caught, 'Student profile could not be loaded'))
      }
    } finally {
      setProfileLoading(false)
    }
  }

  const submitApplication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedPostingForApply) return

    const requiredFields: string[] = []
    if (!cvForm.universityId.trim()) requiredFields.push('University ID')
    if (!cvForm.department.trim()) requiredFields.push('Department / Major')
    const graduationYear = Number(cvForm.graduationYear)
    if (
      !cvForm.graduationYear.trim()
      || !Number.isInteger(graduationYear)
      || graduationYear < 1900
      || graduationYear > 2200
    ) {
      requiredFields.push('Graduation Year')
    }
    const skills = cvForm.skills
      .map(normalizeSkill)
      .filter((skill) => validateSkill(skill) === null)
      .filter((skill, index, items) => items.findIndex((item) => item.toLowerCase() === skill.toLowerCase()) === index)
      .slice(0, 15)
    if (skills.length === 0) requiredFields.push('Skills')
    if (requiredFields.length > 0 || (!cvForm.cvSummary.trim() && !selectedCvFile)) {
      const missingAcademicFields = requiredFields.length > 0
        ? `Complete: ${requiredFields.join(', ')}.`
        : ''
      const missingCv = !cvForm.cvSummary.trim() && !selectedCvFile
        ? 'Add a CV Summary or attach a PDF resume.'
        : ''
      setMutationError([missingAcademicFields, missingCv].filter(Boolean).join(' '))
      return
    }

    setBusyId(selectedPostingForApply.id)
    setMutationError(null)
    try {
      const resumeDataUrl = selectedCvFile ? await readPdfDataUrl(selectedCvFile) : null
      const profilePayload: StudentProfileUpdate = {
        university_id: cvForm.universityId.trim() || null,
        department: cvForm.department.trim() || null,
        graduation_year: graduationYear,
        skills_json: skills,
        cv_summary: cvForm.cvSummary.trim() || null,
        portfolio_url: cvForm.portfolioUrl.trim() || null,
      }
      await workflowApi.saveStudentProfile(profilePayload)
      const notes = [
        coverNote.trim() ? `Cover note:\n${coverNote.trim()}` : '',
        selectedCvFile ? `CV attachment: ${selectedCvFile.name}` : '',
      ].filter(Boolean).join('\n\n') || null
      await createApplication({
        role: selectedPostingForApply.title,
        posting_id: selectedPostingForApply.id,
        company_id: selectedPostingForApply.company_id,
        status: 'applied',
        notes,
        location: selectedPostingForApply.location,
        salary: selectedPostingForApply.salary_min ? Number(selectedPostingForApply.salary_min) : null,
        link: resumeDataUrl,
      })
      setNotice(`Application submitted for ${selectedPostingForApply.title}.`)
      setSelectedPostingForApply(null)
      setSelectedCvFile(null)
      setCoverNote('')
    } catch (caught) {
      setMutationError(formatError(caught, 'Application could not be submitted'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-[var(--text-secondary)]">Student opportunities</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Internship Opportunities</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Only approved and open postings appear here. Availability is rechecked when you apply.</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="relative text-xs text-[var(--text-muted)]">Search
          <Search size={14} className="absolute left-3 top-[34px] text-[var(--text-muted)]" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, company, details" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white pl-9 pr-3 text-sm text-[var(--text-primary)]" />
        </label>

        <label className="text-xs text-[var(--text-muted)]">Category
          <input
            list="internship-category-options"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Any category"
            className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]"
          />
          <datalist id="internship-category-options">
            {categories.map((item) => <option key={item} value={item} />)}
          </datalist>
        </label>

        <label className="text-xs text-[var(--text-muted)]">Work mode
          <input value={workMode} onChange={(event) => setWorkMode(event.target.value)} placeholder="Remote, hybrid…" className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]" />
        </label>

        <label className="text-xs text-[var(--text-muted)]">Location
          <input
            list="internship-location-options"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Any location"
            className="mt-1 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-sm text-[var(--text-primary)]"
          />
          <datalist id="internship-location-options">
            {locations.map((item) => <option key={item} value={item} />)}
          </datalist>
        </label>
      </div>

      {resource.loading && <p className="text-sm text-[var(--text-muted)]">Loading internship opportunities…</p>}
      {(resource.error || mutationError) && <p role="alert" className="text-sm text-[var(--accent-rose)]">{mutationError ?? resource.error}</p>}
      {notice && <p role="status" className="text-sm text-[var(--accent-emerald)]">{notice}</p>}

      <div className="grid gap-3 xl:grid-cols-2">
        {filtered.map((posting) => (
          <GlassCard key={posting.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">{posting.title}</h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{posting.company_name} · {posting.location ?? 'Location flexible'}</p>
              </div>
              <PostingStatusBadge status={posting.approval_status} />
            </div>
            <p className="mt-4 line-clamp-3 text-sm leading-6 text-[var(--text-secondary)]">{posting.description}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1">{posting.work_mode ?? 'Work mode not listed'}</span>
              <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1">{posting.category ?? 'General'}</span>
              <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1 tabular">{posting.remaining_seats} seats remaining</span>
              {posting.deadline && <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1 tabular">Closes {new Date(posting.deadline).toLocaleDateString()}</span>}
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--hairline)] pt-4">
              <button type="button" disabled={busyId === posting.id} onClick={() => void savePosting(posting)} className="h-9 rounded-lg border border-[var(--hairline-strong)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-50">Save posting</button>
              <button type="button" disabled={!posting.can_apply || profileLoading || busyId === posting.id} onClick={() => void openApplyModal(posting)} title={posting.can_apply ? 'Review your CV and apply to this posting' : 'No seats are currently available'} className="h-9 rounded-lg border border-emerald-800/20 bg-emerald-800/[0.06] px-3 text-xs text-[var(--accent-emerald)] disabled:cursor-not-allowed disabled:opacity-40">Apply</button>
            </div>
          </GlassCard>
        ))}
        {!resource.loading && filtered.length === 0 && <GlassCard className="p-8 text-center text-sm text-[var(--text-secondary)] xl:col-span-2">No internship opportunities match these filters.</GlassCard>}
      </div>

      {selectedPostingForApply && (
        <div role="dialog" aria-modal="true" aria-labelledby="apply-modal-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
          <GlassCard className="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-white/70 bg-white/90 p-5 shadow-2xl backdrop-blur-2xl md:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-amber)]">Review CV & Apply</p>
                <h2 id="apply-modal-title" className="mt-1 text-xl font-semibold">{selectedPostingForApply.title}</h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {selectedPostingForApply.company_name} · {selectedPostingForApply.work_mode ?? 'Work mode not listed'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close application review"
                disabled={busyId === selectedPostingForApply.id}
                onClick={() => setSelectedPostingForApply(null)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[var(--hairline)] bg-white/70 text-[var(--text-secondary)] disabled:opacity-50"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            {profileLoading ? (
              <p className="mt-6 text-sm text-[var(--text-secondary)]">Loading your saved CV details…</p>
            ) : (
              <form onSubmit={submitApplication} className="mt-5 space-y-5">
                <p className="text-xs leading-5 text-[var(--text-muted)]">
                  University ID, department, graduation year, and at least one skill are required. Add a CV summary or attach a PDF resume.
                </p>
                {mutationError && (
                  <p role="alert" className="rounded-xl border border-amber-700/25 bg-amber-50/80 px-4 py-3 text-sm leading-6 text-[var(--accent-amber)]">
                    {mutationError}
                  </p>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  <label className="text-sm text-[var(--text-secondary)]">Full name
                    <input value={user?.full_name ?? ''} readOnly aria-readonly="true" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--hairline)] bg-slate-50 px-3 text-[var(--text-secondary)]" />
                    <span className="mt-1 block text-[10px] text-[var(--text-muted)]">Managed by your account profile</span>
                  </label>
                  <label className="text-sm text-[var(--text-secondary)]">University ID
                    <input required maxLength={80} value={cvForm.universityId} onChange={(event) => setCvForm((form) => ({ ...form, universityId: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
                  </label>
                  <label className="text-sm text-[var(--text-secondary)]">Department / Major
                    <input required maxLength={200} value={cvForm.department} onChange={(event) => setCvForm((form) => ({ ...form, department: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
                  </label>
                  <label className="text-sm text-[var(--text-secondary)]">Graduation year
                    <input required type="number" min={1900} max={2200} value={cvForm.graduationYear} onChange={(event) => setCvForm((form) => ({ ...form, graduationYear: event.target.value }))} className="tabular mt-1.5 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
                  </label>
                  <div className="text-sm text-[var(--text-secondary)] md:col-span-2">
                    <span>Skills</span>
                    <SkillTagPicker skills={cvForm.skills} onChange={(skills) => setCvForm((form) => ({ ...form, skills }))} />
                  </div>
                  <label className="text-sm text-[var(--text-secondary)] md:col-span-2">CV summary
                    <textarea rows={4} maxLength={5000} value={cvForm.cvSummary} onChange={(event) => setCvForm((form) => ({ ...form, cvSummary: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-[var(--text-primary)]" />
                  </label>
                  <label className="text-sm text-[var(--text-secondary)] md:col-span-2">LinkedIn / Portfolio URL
                    <input type="url" value={cvForm.portfolioUrl} onChange={(event) => setCvForm((form) => ({ ...form, portfolioUrl: event.target.value }))} placeholder="https://…" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 text-[var(--text-primary)]" />
                  </label>
                  <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Resume / CV file (PDF, max 1.5 MB)
                    <input type="file" accept=".pdf,application/pdf" onChange={(event) => {
                      const file = event.target.files?.[0] ?? null
                      if (file && (!file.name.toLowerCase().endsWith('.pdf') || (file.type && file.type !== 'application/pdf'))) {
                        setSelectedCvFile(null)
                        setFileError('Choose a PDF file to attach your resume.')
                        event.target.value = ''
                        return
                      }
                      if (file && file.size > maxResumeFileSize) {
                        setSelectedCvFile(null)
                        setFileError('This PDF is larger than 1.5 MB. Choose a smaller file.')
                        event.target.value = ''
                        return
                      }
                      setSelectedCvFile(file)
                      setFileError(null)
                    }} className="mt-1.5 block w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] file:mr-3 file:rounded-md file:border-0 file:bg-[var(--bg-slate)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--text-secondary)]" />
                    {fileError && <span role="alert" className="mt-1 block text-xs text-[var(--accent-rose)]">{fileError}</span>}
                    {selectedCvFile && <span className="mt-1 block text-xs text-[var(--text-muted)]">Selected file name will be included with your application: {selectedCvFile.name}</span>}
                  </label>
                  <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Cover note (optional)
                    <textarea rows={3} maxLength={5000} value={coverNote} onChange={(event) => setCoverNote(event.target.value)} placeholder="Add a short note for the recruiter…" className="mt-1.5 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-[var(--text-primary)]" />
                  </label>
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--hairline)] pt-4">
                  <button type="button" disabled={busyId === selectedPostingForApply.id} onClick={() => setSelectedPostingForApply(null)} className="h-10 rounded-lg border border-[var(--hairline-strong)] px-4 text-sm text-[var(--text-secondary)] disabled:opacity-50">Cancel</button>
                  <button type="submit" disabled={busyId === selectedPostingForApply.id || Boolean(fileError)} className="h-10 rounded-lg border border-emerald-800/20 bg-emerald-800/[0.07] px-4 text-sm font-medium text-[var(--accent-emerald)] disabled:opacity-50">
                    {busyId === selectedPostingForApply.id ? 'Submitting…' : 'Save CV & Apply'}
                  </button>
                </div>
              </form>
            )}
          </GlassCard>
        </div>
      )}
    </section>
  )
}

function PostingEditor({
  initial,
  companies,
  onCancel,
  onSave,
}: {
  initial: Posting | null
  companies: EmployerCompanyProfile[]
  onCancel: () => void
  onSave: (payload: PostingInput) => Promise<void>
}) {
  const [companyId, setCompanyId] = useState(initial?.company_id ?? companies[0]?.id ?? 0)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [seats, setSeats] = useState(initial?.total_seats ?? 1)
  const [deadline, setDeadline] = useState(initial?.deadline ? new Date(initial.deadline).toISOString().slice(0, 16) : '')
  const [workMode, setWorkMode] = useState(initial?.work_mode ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [requirements, setRequirements] = useState(initial?.requirements_json.join(', ') ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSave({
        company_id: companyId,
        title: title.trim(),
        description: description.trim(),
        requirements_json: requirements.split(',').map((item) => item.trim()).filter(Boolean),
        location: location.trim() || null,
        salary_min: null,
        salary_max: null,
        total_seats: seats,
        deadline: deadline ? new Date(deadline).toISOString() : null,
        work_mode: workMode.trim() || null,
        category: category.trim() || null,
      })
    } catch (caught) {
      setError(formatError(caught, 'Posting could not be saved'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-[var(--hairline)] bg-[#fcfbf8] p-4">
      {!initial && (
        <label className="block text-sm text-[var(--text-secondary)]">Company
          <select required value={companyId} onChange={(event) => setCompanyId(Number(event.target.value))} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3">
            {companies.map((company) => <option key={company.id} value={company.id}>{company.company_name}</option>)}
          </select>
        </label>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm text-[var(--text-secondary)]">Role title
          <input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Total seats
          <input required type="number" min={1} value={seats} onChange={(event) => setSeats(Number(event.target.value))} className="tabular mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Deadline
          <input type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Work mode
          <input maxLength={60} value={workMode} onChange={(event) => setWorkMode(event.target.value)} placeholder="Remote / Hybrid / On-site" className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Category
          <input maxLength={120} value={category} onChange={(event) => setCategory(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)]">Location
          <input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3" />
        </label>
        <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Description
          <textarea required rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2" />
        </label>
        <label className="text-sm text-[var(--text-secondary)] md:col-span-2">Requirements (comma separated)
          <input value={requirements} onChange={(event) => setRequirements(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--hairline-strong)] bg-white px-3" />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-[var(--accent-rose)]">{error}</p>}
      <div className="flex gap-2">
        <button disabled={saving || (!initial && companies.length === 0)} className="h-10 rounded-lg border border-amber-800/20 bg-amber-800/[0.06] px-4 text-sm text-[var(--accent-amber)] disabled:opacity-50">{saving ? 'Saving…' : initial ? 'Save changes' : 'Submit for approval'}</button>
        <button type="button" onClick={onCancel} className="h-10 rounded-lg border border-[var(--hairline)] px-4 text-sm text-[var(--text-secondary)]">Cancel</button>
      </div>
    </form>
  )
}

function EmployerPostings() {
  const load = useCallback(() => workflowApi.getEmployerPostings(), [])
  const companyLoad = useCallback(() => workflowApi.getCompanies(), [])
  const postings = useAsyncResource(load)
  const companies = useAsyncResource(companyLoad)
  const [editing, setEditing] = useState<Posting | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const save = async (payload: PostingInput) => {
    if (editing) {
      await workflowApi.updatePosting(editing.id, {
        title: payload.title,
        description: payload.description,
        requirements_json: payload.requirements_json,
        location: payload.location,
        total_seats: payload.total_seats,
        deadline: payload.deadline,
        work_mode: payload.work_mode,
        category: payload.category,
      })
    } else {
      await workflowApi.createPosting(payload)
    }
    setEditing(undefined)
    postings.reload()
  }

  const toggleOpen = async (posting: Posting) => {
    setBusyId(posting.id)
    setError(null)
    try {
      await workflowApi.setPostingOpen(posting.id, !posting.is_open)
      postings.reload()
    } catch (caught) {
      setError(formatError(caught, 'Posting availability could not be changed'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--text-secondary)]">Employer workspace</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Internship postings</h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">Edits to approved postings return them to review.</p>
        </div>
        {editing === undefined && <button type="button" onClick={() => { setError(null); setEditing(null) }} className="flex h-10 items-center gap-2 rounded-lg border border-amber-800/20 bg-amber-800/[0.06] px-3.5 text-sm text-[var(--accent-amber)]"><Plus size={16} aria-hidden="true" />New posting</button>}
      </header>
      {(error || postings.error || companies.error) && <p role="alert" className="text-sm text-[var(--accent-rose)]">{error ?? postings.error ?? companies.error}</p>}
      {editing !== undefined && (
        <GlassCard className="p-4 md:p-5">
          {!companies.loading && companies.data && <PostingEditor initial={editing} companies={companies.data} onCancel={() => setEditing(undefined)} onSave={save} />}
          {companies.loading && <p className="text-sm text-[var(--text-muted)]">Loading company profiles…</p>}
          {companies.data?.length === 0 && <p className="text-sm text-[var(--text-secondary)]">Create a company profile before submitting a posting.</p>}
        </GlassCard>
      )}
      {postings.loading && <p className="text-sm text-[var(--text-muted)]">Loading employer postings…</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        {(postings.data ?? []).map((posting) => (
          <GlassCard key={posting.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-lg font-semibold">{posting.title}</h3><p className="mt-1 text-sm text-[var(--text-secondary)]">{posting.company_name} · {posting.category ?? 'General'}</p></div>
              <PostingStatusBadge status={posting.approval_status} />
            </div>
            <p className="mt-4 line-clamp-2 text-sm leading-6 text-[var(--text-secondary)]">{posting.description}</p>
            <p className="tabular mt-3 text-xs text-[var(--text-muted)]">{posting.total_seats} seats · {posting.work_mode ?? 'Work mode not set'} · {posting.deadline ? new Date(posting.deadline).toLocaleDateString() : 'No deadline'}</p>
            {posting.approval_status === 'REJECTED' && <p className="mt-3 text-xs text-[var(--accent-rose)]">Review feedback is available in your company/posting review record.</p>}
            <div className="mt-4 flex gap-2 border-t border-[var(--hairline)] pt-4">
              <button type="button" onClick={() => { setError(null); setEditing(posting) }} className="h-9 rounded-lg border border-[var(--hairline-strong)] px-3 text-xs text-[var(--text-primary)]">Edit</button>
              {posting.approval_status === 'APPROVED' && <button type="button" disabled={busyId === posting.id} onClick={() => void toggleOpen(posting)} className={`h-9 rounded-lg border px-3 text-xs disabled:opacity-50 ${posting.is_open ? 'border-rose-800/20 text-[var(--accent-rose)]' : 'border-emerald-800/20 text-[var(--accent-emerald)]'}`}>{posting.is_open ? 'Close posting' : 'Open posting'}</button>}
              <span className="ml-auto self-center text-[11px] text-[var(--text-muted)]">{posting.is_open ? 'Open' : 'Closed'}</span>
            </div>
          </GlassCard>
        ))}
        {!postings.loading && postings.data?.length === 0 && <GlassCard className="p-8 text-center text-sm text-[var(--text-secondary)] xl:col-span-2">No postings yet. Create a posting to submit it for review.</GlassCard>}
      </div>
    </section>
  )
}

export function PostingsView() {
  const { user } = useAuth()
  const role: UserRole | undefined = user?.role
  if (role === 'STUDENT' || !role) return <StudentPostings />
  if (role === 'EMPLOYER') return <EmployerPostings />
  return (
    <GlassCard className="max-w-2xl p-6">
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--accent-amber)]">Placement officer</p>
      <h2 className="mt-2 text-xl font-semibold">Posting review queue</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">Posting publication controls are restricted to employers. Officer review actions are available through the approval workflow.</p>
    </GlassCard>
  )
}
