import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, API_BASE } from '@/api'

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api()', () => {
  it('calls the backend under /api and returns the JSON', async () => {
    const fetchMock = mockFetch(200, [{ id: 1, name: 'Reizen' }])

    const result = await api<{ id: number; name: string }[]>('/categories')

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE}/api/categories`,
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    )
    expect(result).toEqual([{ id: 1, name: 'Reizen' }])
  })

  it('throws ApiError with the status on an error response', async () => {
    mockFetch(503, { message: 'Service Unavailable' })

    const error = await api('/sparql/queries/01-recent-posts').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 503, message: 'Service Unavailable' })
  })
})
