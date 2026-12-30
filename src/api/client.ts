/**
 * Low-level HTTP client for the CareerMatch API.
 *
 * Every request goes through `request`, so error handling is consistent: a failed request always
 * throws an `ApiError` with a message that can be shown to the user as-is.
 */

export const API_PREFIX = '/api/v1'

/**
 * Where the API lives. Empty (default) = same origin: in development Vite forwards /api to the
 * backend, in Docker nginx does. A deployed frontend (e.g. Vercel) sets VITE_API_BASE_URL at build
 * time to the backend's public URL, e.g. https://careermatch-api.onrender.com
 */
export const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const UNREACHABLE =
  'Cannot reach the CareerMatch API. If it was idle it can take up to a minute to start; please try again.'

interface ValidationIssue {
  loc?: (string | number)[]
  msg?: string
}

/** Turn a FastAPI error body into one readable sentence. */
export function errorMessage(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string' && detail) return detail
  if (Array.isArray(detail) && detail.length > 0) {
    // 422 validation errors: [{loc: ["body", "field"], msg: "..."}]
    return (detail as ValidationIssue[])
      .map((issue) => {
        const field = (issue.loc ?? []).filter((part) => part !== 'body' && part !== 'query').join('.')
        const msg = (issue.msg ?? 'is invalid').replace(/^Value error, /, '')
        return field ? `${field}: ${msg}` : msg
      })
      .join('; ')
  }
  if (status === 502 || status === 503 || status === 504) return UNREACHABLE
  if (status === 404) return 'Not found.'
  return `Request failed (HTTP ${status}).`
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  /** JSON-serialisable body, or FormData for file uploads. */
  body?: unknown
  /** Statuses whose JSON body is returned instead of thrown (e.g. 503 from health checks). */
  acceptStatuses?: number[]
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, acceptStatuses = [], headers, ...init } = options
  const isForm = body instanceof FormData
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${API_PREFIX}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, UNREACHABLE)
  }

  if (response.status === 204) return undefined as T
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok && !acceptStatuses.includes(response.status)) {
    throw new ApiError(response.status, errorMessage(response.status, data))
  }
  return data as T
}
