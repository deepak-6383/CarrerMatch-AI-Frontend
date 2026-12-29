import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'

type Handler = (body: unknown) => { status?: number; body?: unknown }

/**
 * Replace `fetch` with a fake backend: keys are "METHOD /path" (path after /api/v1, query included).
 * Returns the mock so tests can check which requests were made.
 */
export function mockApi(routes: Record<string, Handler | unknown>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input).replace(/^\/api\/v1/, '')
    const key = `${(init?.method ?? 'GET').toUpperCase()} ${url}`
    if (!(key in routes)) return new Response(JSON.stringify({ detail: `No mock for ${key}` }), { status: 500 })
    const route = routes[key]
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body
    const result = typeof route === 'function' ? (route as Handler)(body) : { body: route }
    const status = result.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(result.body ?? null), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Calls made to the fake backend, as "METHOD /path" plus the parsed JSON body. */
export function calls(fetchMock: ReturnType<typeof mockApi>) {
  return fetchMock.mock.calls.map(([input, init]) => ({
    key: `${(init?.method ?? 'GET').toUpperCase()} ${String(input).replace(/^\/api\/v1/, '')}`,
    body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
  }))
}

export function renderPage(element: ReactElement, { path = '/', url = '/' }: { path?: string; url?: string } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path, element },
      { path: '*', element: <p>navigated away</p> },
    ],
    { initialEntries: [url] },
  )
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}
