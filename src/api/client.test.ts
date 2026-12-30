import { describe, expect, it, vi } from 'vitest'

import { ApiError, errorMessage, request } from './client'

describe('errorMessage', () => {
  it('uses the detail string from the backend', () => {
    expect(errorMessage(404, { detail: 'Resume not found.' })).toBe('Resume not found.')
  })

  it('turns 422 validation errors into one readable sentence', () => {
    const body = {
      detail: [
        { loc: ['body', 'text'], msg: 'String should have at least 100 characters' },
        { loc: ['body', 'applied_on'], msg: 'Value error, applied_on cannot be in the future' },
      ],
    }
    expect(errorMessage(422, body)).toBe(
      'text: String should have at least 100 characters; applied_on: applied_on cannot be in the future',
    )
  })

  it('explains an unreachable backend', () => {
    expect(errorMessage(502, null)).toMatch(/Cannot reach the CareerMatch API/)
  })
})

describe('request', () => {
  it('sends JSON and returns the parsed body', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: 1 }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(request('/things', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ ok: 1 })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/v1/things')
    expect(init.body).toBe('{"a":1}')
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
  })

  it('lets the browser set the multipart header for file uploads', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 202 }))
    vi.stubGlobal('fetch', fetchMock)

    await request('/resumes', { method: 'POST', body: new FormData() })
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
  })

  it('returns undefined for 204 No Content', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })))
    await expect(request('/x', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('throws ApiError with the backend message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ detail: 'Already exists.' }), { status: 409 })))
    const error = await request('/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, message: 'Already exists.' })
  })

  it('prefixes requests with VITE_API_BASE_URL when it is set (deployed frontend)', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com/')
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const client = await import('./client')
    await client.request('/things')
    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    expect(url).toBe('https://api.example.com/api/v1/things')
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('throws a clear ApiError when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(request('/x')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/Cannot reach the CareerMatch API/) })
  })

  it('returns the body of accepted error statuses (health checks)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ status: 'unavailable' }), { status: 503 })))
    await expect(request('/health/db', { acceptStatuses: [503] })).resolves.toEqual({ status: 'unavailable' })
  })
})
