export const API_BASE = import.meta.env.VITE_API_BASE ?? '/backend/webtopics'
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, {
    headers: { Accept: 'application/json' },
  })
  const body = await res.json().catch(() => null)

  if (!res.ok) {
    throw new ApiError(res.status, body?.message ?? `HTTP ${res.status}`)
  }

  return body as T
}
