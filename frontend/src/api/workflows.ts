import { apiClient } from './client'
import type {
  ApprovalDecision,
  ApprovalPosting,
  ApprovalQueue,
  CompanyProfileInput,
  EmployerCompanyProfile,
  Interview,
  InterviewInput,
  Notification,
  NotificationReadAllResponse,
  OfficerApproval,
  OfficerReviewDecision,
  Posting,
  PostingInput,
  SavedPosting,
  StudentProfile,
  StudentProfileUpdate,
} from './types'

export type AiStatusResponse = {
  enabled: boolean
  model: string | null
  provider: string
}

export type AiChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

export type AiChatRequest = {
  messages: AiChatMessage[]
  context?: string | null
  attachment_name?: string
  attachment_content?: string
}

export type AiChatResponse = {
  reply: string
  model: string
}

export const getAiStatus = () =>
  apiClient.get<AiStatusResponse>('/ai/status')

export const sendAiChat = (payload: AiChatRequest) =>
  apiClient.post<AiChatResponse>('/ai/chat', payload)

export const workflowApi = {
  listOfficerApprovals: () =>
    apiClient.get<OfficerApproval[]>('/approvals/officers'),

  reviewOfficerApproval: (
    id: number,
    decision: OfficerReviewDecision,
    review_notes: string | null,
  ) =>
    apiClient.post<OfficerApproval>(
      `/approvals/officers/${id}/review`,
      { decision, review_notes },
    ),

  getApprovalCompanies: (queue: ApprovalQueue) =>
    apiClient.get<EmployerCompanyProfile[]>(`/approvals/companies?queue=${queue}`),

  reviewCompany: (
    id: number,
    decision: ApprovalDecision,
    review_notes: string | null,
  ) =>
    apiClient.post<EmployerCompanyProfile>(
      `/approvals/companies/${id}/review`,
      { decision, review_notes },
    ),

  getApprovalPostings: (queue: ApprovalQueue) =>
    apiClient.get<ApprovalPosting[]>(`/approvals/postings?queue=${queue}`),

  reviewPosting: (
    id: number,
    decision: ApprovalDecision,
    review_notes: string | null,
  ) =>
    apiClient.post<ApprovalPosting>(
      `/approvals/postings/${id}/review`,
      { decision, review_notes },
    ),

  getStudentProfile: () =>
    apiClient.get<StudentProfile>('/profiles/students/me'),

  saveStudentProfile: (payload: StudentProfileUpdate) =>
    apiClient.put<StudentProfile>('/profiles/students/me', payload),

  getCompanies: () =>
    apiClient.get<EmployerCompanyProfile[]>('/profiles/companies'),

  createCompany: (payload: CompanyProfileInput) =>
    apiClient.post<EmployerCompanyProfile>('/profiles/companies', payload),

  updateCompany: (id: number, payload: Partial<CompanyProfileInput>) =>
    apiClient.patch<EmployerCompanyProfile>(`/profiles/companies/${id}`, payload),

  getStudentPostings: () =>
    apiClient.get<Posting[]>('/postings/'),

  getEmployerPostings: () =>
    apiClient.get<Posting[]>('/postings/mine'),

  createPosting: (payload: PostingInput) =>
    apiClient.post<Posting>('/postings/', payload),

  updatePosting: (
    id: number,
    payload: Partial<Omit<PostingInput, 'company_id'>>,
  ) =>
    apiClient.patch<Posting>(`/postings/${id}`, payload),

  setPostingOpen: (id: number, open: boolean) =>
    apiClient.post<Posting>(`/postings/${id}/${open ? 'open' : 'close'}`, {}),

  getSaved: () =>
    apiClient.get<SavedPosting[]>('/saved/'),

  addSaved: (postingId: number) =>
    apiClient.post<SavedPosting>(`/saved/${postingId}`, {}),

  removeSaved: (postingId: number) =>
    apiClient.delete<void>(`/saved/${postingId}`),

  getInterviews: (applicationId: number) =>
    apiClient.get<Interview[]>(`/interviews/applications/${applicationId}`),

  createInterview: (applicationId: number, payload: InterviewInput) =>
    apiClient.post<Interview>(
      `/interviews/applications/${applicationId}`,
      payload,
    ),

  rescheduleInterview: (id: number, payload: InterviewInput) =>
    apiClient.post<Interview>(`/interviews/${id}/reschedule`, payload),

  cancelInterview: (id: number) =>
    apiClient.post<Interview>(`/interviews/${id}/cancel`, {}),

  getNotifications: () =>
    apiClient.get<Notification[]>('/notifications/'),

  markNotificationRead: (id: number) =>
    apiClient.post<Notification>(`/notifications/${id}/read`, {}),

  markAllNotificationsRead: () =>
    apiClient.post<NotificationReadAllResponse>(
      '/notifications/read-all',
      {},
    ),
}