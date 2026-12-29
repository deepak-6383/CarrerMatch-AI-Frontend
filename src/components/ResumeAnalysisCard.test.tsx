import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import type { ResumeAnalysisOut } from '../api/types'
import { calls, mockApi, renderPage } from '../test/utils'
import { ResumeAnalysisCard } from './ResumeAnalysisCard'

const analysis: ResumeAnalysisOut = {
  id: 'a1',
  resume_id: 'r1',
  overall_score: 72,
  model: 'qwen3:4b',
  is_stale: false,
  created_at: '2026-12-18T10:00:00Z',
  updated_at: '2026-12-18T10:00:00Z',
  result: {
    overall_score: 72,
    rating: 'good',
    summary: 'A solid resume with a few gaps.',
    components: [
      { key: 'completeness', label: 'Completeness', weight: 25, score: 80, explanation: 'Phone number missing.' },
      { key: 'projects', label: 'Projects', weight: 10, score: null, explanation: 'No projects listed.' },
    ],
    sections: [
      { key: 'phone', label: 'Phone number', importance: 'recommended', present: false, tip: null },
      { key: 'email', label: 'Email', importance: 'required', present: true, tip: null },
    ],
    missing_sections: ['Phone number'],
    technical_skills: ['Python', 'React'],
    soft_skills: ['Teamwork'],
    experience: {
      role_count: 1,
      total_years: 2,
      roles_without_dates: [],
      roles_with_few_bullets: [],
      total_bullets: 3,
      quantified_bullets: 1,
    },
    bullet_issues: [{ role: 'Developer at Acme', text: 'Worked on the login page.', issues: ['weak_opening', 'no_metric'] }],
    projects: [],
    recommendations: [{ priority: 'high', category: 'achievements', message: 'Add measurable results.' }],
    ai_review: {
      suggested_summary: 'Developer with 2 years of Python and React experience.',
      strengths: ['Hands-on React work'],
      bullet_rewrites: [
        { original: 'Worked on the login page.', improved: 'Built the login page, cutting errors by [X%].', reason: 'Action verb and result.' },
      ],
      project_suggestions: [],
    },
    warnings: [],
  },
}

const render = () => renderPage(<ResumeAnalysisCard resumeId="r1" isParsed />)

describe('ResumeAnalysisCard', () => {
  it('offers to analyze when there is no analysis yet, then shows the report', async () => {
    // A plain object is returned as a 200 body; a handler can set the status.
    const api = mockApi({
      'GET /resumes/r1/analysis': () => ({ status: 404, body: { detail: 'Not analyzed' } }),
      'POST /resumes/r1/analysis': analysis,
    })
    render()
    const button = await screen.findByRole('button', { name: 'Analyze my resume' })
    await userEvent.click(button)

    expect(await screen.findByText('A solid resume with a few gaps.')).toBeInTheDocument()
    expect(screen.getByText('Built the login page, cutting errors by [X%].')).toBeInTheDocument()
    expect(screen.getByText('Add measurable results.')).toBeInTheDocument()
    expect(screen.getByText(/Technical skills \(2\): Python, React/)).toBeInTheDocument()
    expect(screen.getByText('n/a')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Analyze again' })).toBeInTheDocument()
    expect(calls(api).map((c) => c.key)).toEqual(['GET /resumes/r1/analysis', 'POST /resumes/r1/analysis'])
  })

  it('shows a saved analysis and warns when it is outdated', async () => {
    const api = mockApi({ 'GET /resumes/r1/analysis': { ...analysis, is_stale: true } })
    render()
    expect(await screen.findByText(/resume changed after this analysis/)).toBeInTheDocument()
    expect(screen.getByText(/weak opening, no measurable result/)).toBeInTheDocument()
    expect(calls(api).map((c) => c.key)).toEqual(['GET /resumes/r1/analysis'])
  })

  it('does not request an analysis for a resume that is not parsed', () => {
    const api = mockApi({})
    renderPage(<ResumeAnalysisCard resumeId="r1" isParsed={false} />)
    expect(screen.queryByText('Resume quality analysis')).not.toBeInTheDocument()
    expect(api).not.toHaveBeenCalled()
  })
})
