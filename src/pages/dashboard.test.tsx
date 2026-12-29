import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { DashboardData } from '../api/types'
import { mockApi, renderPage } from '../test/utils'
import { DashboardPage } from './DashboardPage'

const statuses = { saved: 2, applied: 1, interviewing: 1, offer: 0, accepted: 0, rejected: 1, withdrawn: 0 }

const data: DashboardData = {
  resumes: {
    total: 1,
    analyzed: 1,
    latest: { id: 'r1', filename: 'priya.pdf', status: 'parsed', uploaded_at: '2026-12-18T09:00:00Z', quality_score: 84, quality_is_stale: false },
  },
  jobs: { total: 3, analyzed: 2 },
  matches: {
    total: 2,
    average_score: 61,
    best: null,
    recent: [
      { id: 'm1', job_title: 'Backend Engineer', company_name: 'Nimbus', resume_filename: 'priya.pdf', overall_score: 72, rating: 'good', updated_at: '2026-12-18T10:00:00Z' },
    ],
    by_rating: { excellent: 0, good: 1, fair: 1, low: 0 },
  },
  applications: { total: 5, by_status: statuses, saved: 2, applied: 3, interview_opportunities: 2, accepted: 0, rejected: 1, active: 2 },
  skill_gaps: { resume_filename: 'priya.pdf', jobs_compared: 2, gaps: [{ skill: 'Redis', job_count: 2, jobs: ['Backend Engineer at Nimbus', 'SRE at Acme'] }] },
  interviews: { total: 1, answered_questions: 3, average_score: 58 },
  recent_activity: [
    { kind: 'match_computed', title: 'Match scored 72/100', detail: 'Backend Engineer at Nimbus', at: '2026-12-18T10:00:00Z', link: '/matches/m1' },
  ],
}

const routes = {
  'GET /dashboard': data,
  'GET /applications': [],
  'GET /health': { status: 'ok' },
  'GET /health/db': { status: 'ok', latency_ms: 12 },
  'GET /llm/health': { status: 'ok', model: 'qwen3:4b', model_available: true },
}

describe('DashboardPage', () => {
  it('shows the statistics from the dashboard endpoint', async () => {
    mockApi(routes)
    renderPage(<DashboardPage />)
    expect(await screen.findByText('84/100')).toBeInTheDocument() // resume quality
    expect(screen.getByText('61/100')).toBeInTheDocument() // average match score
    expect(screen.getByText('58/100')).toBeInTheDocument() // interview practice
    expect(screen.getByText('Redis')).toBeInTheDocument()
    expect(screen.getByText('Match scored 72/100')).toBeInTheDocument()

    const pipeline = screen.getByRole('list', { name: 'Applications per status' })
    const saved = within(pipeline).getByText('Saved').closest('li')!
    expect(saved).toHaveTextContent('2')
    expect(screen.getByText('Interviews').closest('a')).toHaveTextContent('2')
  })

  it('welcomes a new user', async () => {
    const empty: DashboardData = {
      ...data,
      resumes: { total: 0, analyzed: 0, latest: null },
      jobs: { total: 0, analyzed: 0 },
      skill_gaps: { resume_filename: null, jobs_compared: 0, gaps: [] },
      recent_activity: [],
    }
    mockApi({ ...routes, 'GET /dashboard': empty })
    renderPage(<DashboardPage />)
    expect(await screen.findByText('Welcome to CareerMatch AI')).toBeInTheDocument()
    expect(screen.getByText(/Match your latest resume with jobs/)).toBeInTheDocument()
  })
})
