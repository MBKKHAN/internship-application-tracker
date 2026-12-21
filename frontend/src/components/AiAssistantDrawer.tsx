import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Bot, Paperclip, Send, Sparkles, X } from 'lucide-react'
import type { ApprovalPosting, Interview, Posting, StudentProfile, UserRole } from '../api/types'
import {
  getAiStatus,
  sendAiChat,
  workflowApi,
} from '../api/workflows'
import type {
  AiChatMessage,
  AiChatRequest,
  AiStatusResponse,
} from '../api/workflows'
import { useAuth } from '../auth/AuthContext'
import { useWorkspace } from '../data/WorkspaceContext'

type ChatMessage = AiChatMessage
type AiStatus = AiStatusResponse

type WorkspacePosting = Posting | ApprovalPosting

type AttachedDocument = {
  name: string
  content: string
}

const MAX_ATTACHMENT_BYTES = 1.5 * 1024 * 1024
const TERMINAL_APPLICATION_STATUSES = new Set(['offer', 'rejected', 'withdrawn'])

const QUICK_PROMPTS: Record<UserRole, string[]> = {
  STUDENT: [
    'Help me polish my CV summary for internship applications.',
    'Give me mock interview questions for an internship.',
    'Help me identify skill gaps for my target role.',
  ],
  EMPLOYER: [
    'Help me draft a clear internship job description.',
    'Suggest technical interview questions for an intern.',
    'Create a fair candidate evaluation rubric.',
  ],
  PLACEMENT_OFFICER: [
    'Give me an internship approval review checklist.',
    'Suggest ways to improve cohort internship readiness.',
    'Help me plan student placement follow-ups.',
  ],
}

function readPdfDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected PDF.'))
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not read the selected PDF.'))
    }
    reader.readAsDataURL(file)
  })
}

function formatError(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'detail' in error) {
    const detail = error.detail
    if (typeof detail === 'string') return detail
  }
  return 'The assistant could not complete that request. Please try again.'
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>
      : part
  ))
}

function renderAssistantMarkdown(content: string): ReactNode[] {
  const blocks: Array<{ type: 'line'; text: string } | { type: 'list'; items: string[] }> = []
  let listItems: string[] = []

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems })
      listItems = []
    }
  }

  for (const line of content.split(/\r?\n/)) {
    const bullet = /^\s*[-*]\s+(.+)$/.exec(line)
    if (bullet) {
      listItems.push(bullet[1])
    } else {
      flushList()
      blocks.push({ type: 'line', text: line })
    }
  }
  flushList()

  return blocks.map((block, index) => {
    if (block.type === 'list') {
      return (
        <ul key={`list-${index}`} className="my-1 list-disc space-y-1 pl-5">
          {block.items.map((item, itemIndex) => (
            <li key={`item-${itemIndex}`}>
              {renderInlineMarkdown(item, `list-${index}-${itemIndex}`)}
            </li>
          ))}
        </ul>
      )
    }
    if (!block.text.trim()) return <div key={`space-${index}`} className="h-2" />
    return (
      <p key={`line-${index}`}>
        {renderInlineMarkdown(block.text, `line-${index}`)}
      </p>
    )
  })
}

export function AiAssistantDrawer() {
  const { user } = useAuth()
  const { applications, companies } = useWorkspace()
  const [isOpen, setIsOpen] = useState(false)
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [statusLoading, setStatusLoading] = useState(true)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [attachment, setAttachment] = useState<AttachedDocument | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null)
  const [postings, setPostings] = useState<WorkspacePosting[]>([])
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [workspaceContextLoading, setWorkspaceContextLoading] = useState(true)
  const [workspaceContextError, setWorkspaceContextError] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const workspaceContext = useMemo(() => {
    const activeApplications = applications
      .filter((application) => !TERMINAL_APPLICATION_STATUSES.has(application.status))
      .slice(0, 12)
      .map((application) => ({
        role: application.role,
        company: companies.find((company) => company.id === application.company_id)?.name ?? null,
        status: application.status,
      }))
    const postingSummaries = postings.slice(0, 12).map((posting) => ({
      title: posting.title,
      company: 'company_name' in posting
        ? posting.company_name
        : companies.find((company) => company.id === posting.company_id)?.name ?? null,
      status: 'approval_status' in posting ? posting.approval_status : posting.status,
      open: 'is_open' in posting ? posting.is_open : undefined,
    }))
    const applicationRoles = new Map(
      applications.map((application) => [application.id, application.role]),
    )
    const interviewSummaries = [...interviews]
      .sort((left, right) => left.scheduled_at.localeCompare(right.scheduled_at))
      .slice(0, 12)
      .map((interview) => ({
        role: applicationRoles.get(interview.application_id) ?? null,
        scheduled_at: interview.scheduled_at,
        status: interview.status,
      }))

    return JSON.stringify({
      user: user ? { full_name: user.full_name, role: user.role } : null,
      student_profile: user?.role === 'STUDENT' && studentProfile
        ? {
            university_id: studentProfile.university_id,
            department: studentProfile.department,
            graduation_year: studentProfile.graduation_year,
            skills: studentProfile.skills_json.slice(0, 24),
            cv_summary: studentProfile.cv_summary?.slice(0, 1200) ?? null,
            portfolio_url: studentProfile.portfolio_url,
          }
        : null,
      active_applications: activeApplications,
      postings: postingSummaries,
      interviews: interviewSummaries,
    }).slice(0, 4000)
  }, [applications, companies, interviews, postings, studentProfile, user])

  useEffect(() => {
    let active = true

    if (!user?.id) {
      setStatusLoading(false)
      return () => {
        active = false
      }
    }

    getAiStatus()
      .then((result) => {
        if (active) setStatus(result)
      })
      .catch((requestError: unknown) => {
        if (active) setError(formatError(requestError))
      })
      .finally(() => {
        if (active) setStatusLoading(false)
      })

    return () => {
      active = false
    }
  }, [user?.id])

  useEffect(() => {
    let active = true
    const role = user?.role

    if (!user?.id || !role) {
      setWorkspaceContextLoading(false)
      return () => {
        active = false
      }
    }

    setWorkspaceContextLoading(true)
    setWorkspaceContextError(null)
    const profileRequest = role === 'STUDENT'
      ? workflowApi.getStudentProfile().catch((requestError: unknown) => {
          if (active) setWorkspaceContextError(formatError(requestError))
          return null
        })
      : Promise.resolve(null)
    const postingsRequest: Promise<WorkspacePosting[]> = role === 'STUDENT'
      ? workflowApi.getStudentPostings()
      : role === 'EMPLOYER'
        ? workflowApi.getEmployerPostings()
        : workflowApi.getApprovalPostings('pending')
    const safePostingsRequest = postingsRequest.catch((requestError: unknown) => {
      if (active) setWorkspaceContextError(formatError(requestError))
      return []
    })
    const interviewsRequest = Promise.all(
      applications.slice(0, 20).map(async (application) => {
        try {
          return await workflowApi.getInterviews(application.id)
        } catch (requestError: unknown) {
          if (active) setWorkspaceContextError(formatError(requestError))
          return []
        }
      }),
    ).then((items) => items.flat())

    Promise.all([profileRequest, safePostingsRequest, interviewsRequest])
      .then(([profile, postingItems, interviewItems]) => {
        if (!active) return
        setStudentProfile(profile)
        setPostings(postingItems)
        setInterviews(interviewItems)
      })
      .finally(() => {
        if (active) setWorkspaceContextLoading(false)
      })

    return () => {
      active = false
    }
  }, [applications, user?.id, user?.role])

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [isOpen, messages, sending])

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  const attachFile = async (file: File) => {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError('Choose a CV or document that is 1.5 MB or smaller.')
      return
    }

    const extension = file.name.split('.').pop()?.toLowerCase()
    if (!extension || !['pdf', 'txt', 'md'].includes(extension)) {
      setError('Attach a PDF, TXT, or Markdown (.md) document.')
      return
    }

    try {
      const content = extension === 'pdf'
        ? await readPdfDataUrl(file).then((dataUrl) => {
            const comma = dataUrl.indexOf(',')
            if (comma < 0) throw new Error('Could not read the selected PDF.')
            return `data:application/pdf;base64,${dataUrl.slice(comma + 1)}`
          })
        : await file.text()
      setAttachment({ name: file.name, content })
      setError(null)
    } catch (readError: unknown) {
      setError(formatError(readError))
    }
  }

  const submitMessage = async (value: string) => {
    const content = value.trim() || (
      attachment ? 'Please review the attached CV or resume and suggest improvements.' : ''
    )
    if (!content || sending || !status?.enabled || !user?.id) return

    const nextMessages = [...messages, { role: 'user' as const, content }].slice(-20)
    setMessages(nextMessages)
    setDraft('')
    setError(null)
    setSending(true)

    try {
      const payload: AiChatRequest = {
        messages: nextMessages,
        context: workspaceContext,
        ...(attachment
          ? {
              attachment_name: attachment.name,
              attachment_content: attachment.content,
            }
          : {}),
      }
      const result = await sendAiChat(payload)
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: result.reply },
      ])
      if (attachment) setAttachment(null)
    } catch (requestError: unknown) {
      setError(formatError(requestError))
    } finally {
      setSending(false)
    }
  }

  if (!user || typeof document === 'undefined') return null

  const prompts = QUICK_PROMPTS[user.role]

  return createPortal(
    <>
      {isOpen && (
        <section
          id="atlas-ai-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="atlas-ai-title"
          className="fixed bottom-20 right-5 z-40 flex h-[min(580px,72vh)] max-h-[72vh] min-h-[320px] w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl glass-panel shadow-2xl sm:w-[360px]"
        >
          <header className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-700/[0.08] text-cyan-800">
                <Bot size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 id="atlas-ai-title" className="font-semibold text-[var(--text-primary)]">
                  Atlas AI
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Internship Atlas assistant
                </p>
                <span
                  title={workspaceContextError ?? 'Profile and pipeline summaries are included with your messages.'}
                  className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] ${
                    workspaceContextLoading
                      ? 'bg-slate-100 text-slate-600'
                      : workspaceContextError
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-emerald-50 text-emerald-800'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${
                    workspaceContextLoading
                      ? 'bg-slate-400'
                      : workspaceContextError
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`} />
                  {workspaceContextLoading
                    ? 'Syncing workspace context…'
                    : workspaceContextError
                      ? 'Workspace context partially synced'
                      : 'Workspace context synced'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close Atlas AI"
              className="grid h-9 w-9 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-black/[0.04]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {statusLoading && (
              <p role="status" className="rounded-xl bg-white/70 px-3 py-2.5 text-sm text-[var(--text-secondary)]">
                Checking assistant availability…
              </p>
            )}

            {workspaceContextError && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Some workspace details could not be loaded. Atlas AI will use the available context.
              </p>
            )}

            {error && (
              <p role="alert" className="rounded-xl border border-rose-300/50 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
                {error}
              </p>
            )}

            {status && !status.enabled && (
              <div className="rounded-xl border border-[var(--hairline)] bg-white/70 px-3 py-3 text-sm text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">Assistant setup required</p>
                <p className="mt-1">
                  Configure <code>AI_API_KEY</code> on the backend to enable Atlas AI.
                </p>
              </div>
            )}

            {status?.enabled && (
              <>
                <div className="rounded-xl bg-white/75 px-3 py-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  I can help with internship preparation and portal workflows. What would you like to work on?
                </div>

                <div className="flex flex-wrap gap-2" aria-label="Suggested prompts">
                  {prompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending}
                      onClick={() => void submitMessage(prompt)}
                      className="rounded-full border border-[var(--hairline)] bg-white/80 px-3 py-1.5 text-left text-xs text-[var(--text-secondary)] transition hover:border-cyan-700/30 hover:bg-cyan-50 disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[90%] whitespace-pre-wrap rounded-xl px-3 py-2.5 text-sm leading-relaxed ${
                  message.role === 'user'
                    ? 'ml-auto bg-cyan-800 text-white'
                    : 'bg-white/80 text-[var(--text-secondary)]'
                }`}
              >
                {message.role === 'assistant'
                  ? renderAssistantMarkdown(message.content)
                  : message.content}
              </div>
            ))}

            {sending && (
              <p role="status" className="w-fit rounded-xl bg-white/80 px-3 py-2.5 text-sm text-[var(--text-muted)]">
                Atlas AI is thinking…
              </p>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              void submitMessage(draft)
            }}
            className="flex flex-col gap-2 border-t border-[var(--hairline)] bg-white/50 p-3"
          >
            {attachment && (
              <div className="flex max-w-full items-center gap-2 self-start rounded-full border border-[var(--hairline)] bg-white/75 py-1 pl-2.5 pr-1 text-xs text-[var(--text-secondary)]">
                <Paperclip size={13} aria-hidden="true" />
                <span className="max-w-48 truncate">{attachment.name}</span>
                <button
                  type="button"
                  aria-label={`Remove attached document ${attachment.name}`}
                  onClick={() => setAttachment(null)}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-black/[0.05]"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                aria-label="Choose a CV or document"
                className="hidden"
                disabled={!status?.enabled || statusLoading || sending}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ''
                  if (file) void attachFile(file)
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach CV"
                title="Attach a PDF, TXT, or Markdown file (1.5 MB max)"
                disabled={!status?.enabled || statusLoading || sending}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-white/85 px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-white disabled:opacity-50"
              >
                <Paperclip size={15} aria-hidden="true" />
                Attach CV
              </button>
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    void submitMessage(draft)
                  }
                }}
                maxLength={4000}
                rows={2}
                aria-label="Message Atlas AI"
                placeholder="Ask a career or internship question…"
                disabled={!status?.enabled || statusLoading || sending}
                className="min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-[var(--hairline)] bg-white/90 px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-cyan-700/40 disabled:opacity-60"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={!status?.enabled || statusLoading || sending || (!draft.trim() && !attachment)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan-800 text-white transition hover:bg-cyan-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={17} aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      )}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="atlas-ai-panel"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#0f2133] px-4 py-2.5 text-sm font-medium text-white shadow-lg transition hover:bg-[#19334b]"
      >
        <Sparkles size={16} aria-hidden="true" />
        Atlas AI
      </button>
    </>,
    document.body,
  )
}
