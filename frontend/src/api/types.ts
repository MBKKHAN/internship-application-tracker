export type ApplicationStatus = 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected' | 'withdrawn'
export type UserRole = 'STUDENT' | 'EMPLOYER' | 'PLACEMENT_OFFICER'
export type RegistrationRole = UserRole
export type OfficerApprovalStatus = 'pending' | 'approved' | 'rejected'
export type OfficerReviewDecision = Extract<OfficerApprovalStatus, 'approved' | 'rejected'>
export type PostingStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLOSED'
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type InterviewStatus = 'SCHEDULED' | 'CANCELLED'
export type ApprovalQueue = 'pending' | 'reviewed'
export type ApprovalDecision = 'approve' | 'reject'

export type Application = {
  id: number
  user_id: number
  student_id: number
  posting_id: number | null
  company_id: number | null
  role: string
  status: ApplicationStatus
  cv_snapshot_json?: string | Record<string, unknown> | null
  notes: string | null
  location: string | null
  salary: string | null
  link: string | null
  created_at: string
  updated_at: string
}

export type CompanyProfile = {
  id: number
  name: string
  website: string | null
  location: string | null
  created_at: string
  updated_at: string
}

export type AuthUser = {
  id: number
  email: string
  full_name: string
  role: UserRole
  officer_approval_status: OfficerApprovalStatus
  is_active: boolean
  created_at: string
  updated_at: string
}

export type OfficerApproval = Pick<
  AuthUser,
  'id' | 'email' | 'full_name' | 'role' | 'officer_approval_status' | 'is_active' | 'created_at' | 'updated_at'
>

export type TokenResponse = {
  access_token: string
  token_type: 'bearer'
}

export type ApplicationCreate = {
  role: string
  posting_id?: number | null
  company_id: number | null
  status: ApplicationStatus
  notes: string | null
  location: string | null
  salary: number | null
  link: string | null
}

export type ApplicationUpdate = Partial<Omit<ApplicationCreate, 'status'>>

export type CompanyCreate = {
  name: string
  website: string | null
  location: string | null
}

export type StudentProfile = {
  user_id: number
  university_id: string | null
  department: string | null
  graduation_year: number | null
  skills_json: string[]
  cv_summary: string | null
  portfolio_url: string | null
  created_at: string
  updated_at: string
}

export type StudentProfileUpdate = Partial<Omit<StudentProfile, 'user_id' | 'created_at' | 'updated_at'>>

export type EmployerCompanyProfile = {
  id: number
  company_name: string
  industry: string | null
  website: string | null
  location: string | null
  description: string | null
  approval_status: ApprovalStatus
  review_notes: string | null
  reviewed_by_user_id: number | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export type CompanyProfileInput = {
  company_name: string
  industry: string | null
  website: string | null
  location: string | null
  description: string | null
}

export type Posting = {
  id: number
  company_id: number
  company_name: string
  title: string
  description: string
  requirements_json: string[]
  location: string | null
  salary_min: string | null
  salary_max: string | null
  total_seats: number
  deadline: string | null
  work_mode: string | null
  category: string | null
  approval_status: PostingStatus
  is_open: boolean
  is_expired: boolean
  can_apply: boolean
  remaining_seats: number
  created_at: string
  updated_at: string
}

export type PostingInput = {
  company_id: number
  title: string
  description: string
  requirements_json: string[]
  location: string | null
  salary_min: number | null
  salary_max: number | null
  total_seats: number
  deadline: string | null
  work_mode: string | null
  category: string | null
}

export type ApprovalPosting = {
  id: number
  company_id: number
  created_by_user_id: number
  title: string
  description: string
  requirements_json: string[]
  location: string | null
  salary_min: number | null
  salary_max: number | null
  deadline_at: string | null
  openings: number
  status: PostingStatus
  review_notes: string | null
  reviewed_by_user_id: number | null
  reviewed_at: string | null
  approved_by_user_id: number | null
  approved_at: string | null
  created_at: string
  updated_at: string
}

export type SavedPosting = {
  id: number
  posting_id: number
  title: string
  company_id: number
  company_name: string
  description: string
  location: string | null
  salary_min: string | null
  salary_max: string | null
  total_seats: number
  deadline: string | null
  category: string | null
  work_mode: string | null
  approval_status: PostingStatus
  is_open: boolean
  is_expired: boolean
  can_apply: boolean
  remaining_seats: number
  saved_at: string
}

export type Interview = {
  id: number
  application_id: number
  scheduled_by_user_id: number | null
  scheduled_at: string
  mode_or_link: string | null
  meeting_notes: string | null
  status: InterviewStatus
  created_at: string
}

export type InterviewInput = {
  scheduled_at: string
  mode_or_link: string
  meeting_notes: string | null
}

export type Notification = {
  id: number
  title: string
  body: string
  read_at: string | null
  created_at: string
}

export type NotificationReadAllResponse = {
  updated: number
}
