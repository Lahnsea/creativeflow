const BASE_URL = 'http://localhost:3000/api'

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('cf_token')
}

export function getUser() {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem('cf_user')
  return raw ? JSON.parse(raw) : null
}

export function saveAuth(token: string, user: unknown) {
  localStorage.setItem('cf_token', token)
  localStorage.setItem('cf_user', JSON.stringify(user))
}

export function clearAuth() {
  localStorage.removeItem('cf_token')
  localStorage.removeItem('cf_user')
}

export async function apiFetch<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.error || 'Terjadi kesalahan pada server')
  }
  return data
}