/**
 * TanStack Query hooks: caching, loading/error state and automatic refreshing of server data.
 *
 * Resumes and job descriptions are analyzed by the AI in the background after upload, so their
 * queries poll every few seconds while any item is still `pending` or `processing`, and stop
 * as soon as everything is finished.
 */
import { useQuery } from '@tanstack/react-query'

import { ApiError } from './client'
import { api } from './endpoints'
import type { ParseStatus } from './types'

export const keys = {
  resumes: ['resumes'] as const,
  resume: (id: string) => ['resumes', id] as const,
  resumeAnalysis: (id: string) => ['resumes', id, 'analysis'] as const,
  jobs: ['jobs'] as const,
  job: (id: string) => ['jobs', id] as const,
  matches: ['matches'] as const,
  match: (id: string) => ['matches', id] as const,
  threads: ['agent-threads'] as const,
  thread: (id: string) => ['agent-threads', id] as const,
  applications: ['applications'] as const,
  application: (id: string) => ['applications', id] as const,
  interviews: ['interviews'] as const,
  interview: (id: string) => ['interviews', id] as const,
  dashboard: ['dashboard'] as const,
  health: ['health'] as const,
}

const POLL_MS = 2500

export function isAnalyzing(status: ParseStatus): boolean {
  return status === 'pending' || status === 'processing'
}

function pollWhileAnalyzing(items: { status: ParseStatus }[] | { status: ParseStatus } | undefined) {
  if (!items) return false
  const list = Array.isArray(items) ? items : [items]
  return list.some((item) => isAnalyzing(item.status)) ? POLL_MS : false
}

export const useResumes = () =>
  useQuery({ queryKey: keys.resumes, queryFn: api.resumes.list, refetchInterval: (q) => pollWhileAnalyzing(q.state.data) })

export const useResume = (id: string) =>
  useQuery({
    queryKey: keys.resume(id),
    queryFn: () => api.resumes.get(id),
    refetchInterval: (q) => pollWhileAnalyzing(q.state.data),
  })

/** The saved quality analysis of a resume, or null if it has not been analyzed yet (404). */
export const useResumeAnalysis = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: keys.resumeAnalysis(id),
    queryFn: async () => {
      try {
        return await api.resumes.analysis(id)
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }
    },
    enabled,
  })

export const useJobs = () =>
  useQuery({ queryKey: keys.jobs, queryFn: api.jobs.list, refetchInterval: (q) => pollWhileAnalyzing(q.state.data) })

export const useJob = (id: string) =>
  useQuery({
    queryKey: keys.job(id),
    queryFn: () => api.jobs.get(id),
    refetchInterval: (q) => pollWhileAnalyzing(q.state.data),
  })

export const useMatches = () => useQuery({ queryKey: keys.matches, queryFn: api.matches.list })

export const useMatch = (id: string) => useQuery({ queryKey: keys.match(id), queryFn: () => api.matches.get(id) })

export const useThreads = () => useQuery({ queryKey: keys.threads, queryFn: api.agent.threads })

export const useThread = (id: string | null) =>
  useQuery({ queryKey: keys.thread(id ?? ''), queryFn: () => api.agent.thread(id!), enabled: id !== null })

export const useApplications = () => useQuery({ queryKey: keys.applications, queryFn: () => api.applications.list() })

export const useApplication = (id: string) =>
  useQuery({ queryKey: keys.application(id), queryFn: () => api.applications.get(id) })

/** Interviews generate their questions in the background: poll while any is still generating. */
function pollWhileGenerating(items: { status: string }[] | { status: string } | undefined) {
  if (!items) return false
  const list = Array.isArray(items) ? items : [items]
  return list.some((item) => item.status === 'generating') ? POLL_MS : false
}

export const useInterviews = () =>
  useQuery({ queryKey: keys.interviews, queryFn: () => api.interviews.list(), refetchInterval: (q) => pollWhileGenerating(q.state.data) })

export const useInterview = (id: string) =>
  useQuery({
    queryKey: keys.interview(id),
    queryFn: () => api.interviews.get(id),
    refetchInterval: (q) => pollWhileGenerating(q.state.data),
  })

export const useDashboard = () => useQuery({ queryKey: keys.dashboard, queryFn: api.dashboard })

export const useHealth = () =>
  useQuery({
    queryKey: keys.health,
    queryFn: async () => {
      const [app, database, llm] = await Promise.allSettled([api.health.app(), api.health.database(), api.health.llm()])
      return {
        api: app.status === 'fulfilled',
        database: database.status === 'fulfilled' ? database.value : null,
        llm: llm.status === 'fulfilled' ? llm.value : null,
      }
    },
    refetchInterval: 30_000,
  })
