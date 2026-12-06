export type ApplicationStatus = 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected' | 'withdrawn'

export type Application = {
  id: number
  user_id: number
  company_id: number | null
  role: string
  status: ApplicationStatus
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
  is_active: boolean
  created_at: string
  updated_at: string
}

export type TokenResponse = {
  access_token: string
  token_type: 'bearer'
}

export type ApplicationCreate = {
  role: string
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
