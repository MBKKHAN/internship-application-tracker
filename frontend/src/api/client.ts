export type ApiError = {
  status: number
  detail: string
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1'

export class ApiClient {
  private readonly baseUrl: string
  private unauthorizedHandler: (() => void) | null = null

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl
  }

  setUnauthorizedHandler(handler: (() => void) | null): void {
    this.unauthorizedHandler = handler
  }

  private getToken(): string | null {
    return globalThis.localStorage?.getItem('access_token') ?? null
  }

  async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken()
    const headers = new Headers(options.headers)
    if (!headers.has('Content-Type') && options.body) headers.set('Content-Type', 'application/json')
    if (token) headers.set('Authorization', `Bearer ${token}`)

    const response = await fetch(`${this.baseUrl}${path}`, { ...options, headers })
    if (!response.ok) {
      let detail = 'The request could not be completed'
      try {
        const body = await response.json() as { detail?: string }
        detail = body.detail ?? detail
      } catch {
        detail = response.statusText || detail
      }
      if (
        response.status === 401
        && token
        && !path.startsWith('/auth/login')
        && !path.startsWith('/auth/register')
      ) {
        globalThis.localStorage?.removeItem('access_token')
        this.unauthorizedHandler?.()
      }
      throw { status: response.status, detail } satisfies ApiError
    }
    if (response.status === 204) return undefined as T
    return await response.json() as T
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path)
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'POST', body: JSON.stringify(body) })
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PATCH', body: JSON.stringify(body) })
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body: JSON.stringify(body) })
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' })
  }
}

export const apiClient = new ApiClient()
