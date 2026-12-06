import { apiClient } from './client'
import type {
  CompanyProfileInput,
  EmployerCompanyProfile,
  Interview,
  InterviewInput,
  Posting,
  PostingInput,
  SavedPosting,
  StudentProfile,
  StudentProfileUpdate,
} from './types'

export const workflowApi = {
  getStudentProfile: () => apiClient.get<StudentProfile>('/profiles/students/me'),
  saveStudentProfile: (payload: StudentProfileUpdate) =>
    apiClient.put<StudentProfile>('/profiles/students/me', payload),
  getCompanies: () => apiClient.get<EmployerCompanyProfile[]>('/profiles/companies'),
  createCompany: (payload: CompanyProfileInput) =>
    apiClient.post<EmployerCompanyProfile>('/profiles/companies', payload),
  updateCompany: (id: number, payload: Partial<CompanyProfileInput>) =>
    apiClient.patch<EmployerCompanyProfile>(`/profiles/companies/${id}`, payload),
  getStudentPostings: () => apiClient.get<Posting[]>('/postings/'),
  getEmployerPostings: () => apiClient.get<Posting[]>('/postings/mine'),
  createPosting: (payload: PostingInput) =>
    apiClient.post<Posting>('/postings/', payload),
  updatePosting: (id: number, payload: Partial<Omit<PostingInput, 'company_id'>>) =>
    apiClient.patch<Posting>(`/postings/${id}`, payload),
  setPostingOpen: (id: number, open: boolean) =>
    apiClient.post<Posting>(`/postings/${id}/${open ? 'open' : 'close'}`, {}),
  getSaved: () => apiClient.get<SavedPosting[]>('/saved/'),
  addSaved: (postingId: number) =>
    apiClient.post<SavedPosting>(`/saved/${postingId}`, {}),
  removeSaved: (postingId: number) =>
    apiClient.delete<void>(`/saved/${postingId}`),
  getInterviews: (applicationId: number) =>
    apiClient.get<Interview[]>(`/interviews/applications/${applicationId}`),
  createInterview: (applicationId: number, payload: InterviewInput) =>
    apiClient.post<Interview>(`/interviews/applications/${applicationId}`, payload),
  rescheduleInterview: (id: number, payload: InterviewInput) =>
    apiClient.post<Interview>(`/interviews/${id}/reschedule`, payload),
  cancelInterview: (id: number) =>
    apiClient.post<Interview>(`/interviews/${id}/cancel`, {}),
}
