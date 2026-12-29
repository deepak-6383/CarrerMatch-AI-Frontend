import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import type { InterviewDetail } from '../api/types'
import { calls, mockApi, renderPage } from '../test/utils'
import { InterviewDetailPage } from './InterviewDetailPage'
import { buildInterview, InterviewsPage } from './InterviewsPage'

const base = {
  id: 'i1',
  resume_id: 'r1',
  job_description_id: null,
  resume_filename: 'priya.pdf',
  job_title: null,
  company_name: null,
  error_message: null,
  answered_count: 0,
  average_score: null,
  created_at: '2026-12-18T10:00:00Z',
  updated_at: '2026-12-18T10:00:00Z',
  model: 'qwen3:4b',
  skill_gaps: [],
  warnings: [],
  prep_topics: [],
}

const question = {
  id: 'q1',
  position: 1,
  category: 'technical' as const,
  question: 'How did you reduce PostgreSQL latency?',
  focus: 'PostgreSQL',
  resume_evidence: 'Reduced PostgreSQL query latency by 40%',
  suggested_answer: 'I added indexes, cutting latency by 40%.',
  criteria: ['Explains the approach', 'States the result'],
  answer: null,
  answered_at: null,
  evaluation: null,
}

const ready: InterviewDetail = { ...base, status: 'ready', question_count: 2, questions: [question, { ...question, id: 'q2', position: 2, question: 'Tell me about teamwork.', category: 'hr', focus: 'Teamwork' }] }

const answered: InterviewDetail = {
  ...ready,
  answered_count: 1,
  average_score: 50,
  questions: [
    {
      ...question,
      answer: 'I added composite indexes to the slow queries.',
      answered_at: '2026-12-18T10:05:00Z',
      evaluation: {
        score: 50,
        rating: 'needs_work',
        criteria: [
          { criterion: 'Explains the approach', status: 'met', feedback: 'Clear.', answer_quote: 'added composite indexes' },
          { criterion: 'States the result', status: 'not_met', feedback: 'No result given.', answer_quote: null },
        ],
        strengths: ['Concrete technique.'],
        improvements: ['Add the measured result, e.g. [X%].'],
        model: 'qwen3:4b',
        warnings: [],
      },
    },
    ready.questions[1]!,
  ],
  prep_topics: [{ topic: 'PostgreSQL', reason: 'Scored 50/100 on a technical question.', priority: 'medium', source: 'answer' }],
}

const renderDetail = () => renderPage(<InterviewDetailPage />, { path: '/interviews/:interviewId', url: '/interviews/i1' })

describe('buildInterview', () => {
  it('validates the form', () => {
    expect(buildInterview('', '', 6)).toBe('Choose a resume.')
    expect(buildInterview('r1', '', 2)).toMatch(/between 3 and 10/)
    expect(buildInterview('r1', '', 11)).toMatch(/between 3 and 10/)
    expect(buildInterview('r1', '', 6)).toEqual({ resume_id: 'r1', job_description_id: null, question_count: 6 })
    expect(buildInterview('r1', 'j1', 4)).toEqual({ resume_id: 'r1', job_description_id: 'j1', question_count: 4 })
  })
})

describe('InterviewsPage', () => {
  it('starts an interview for a parsed resume and job', async () => {
    const api = mockApi({
      'GET /resumes': [
        { id: 'r1', original_filename: 'priya.pdf', status: 'parsed' },
        { id: 'r2', original_filename: 'draft.pdf', status: 'processing' },
      ],
      'GET /job-descriptions': [{ id: 'j1', status: 'parsed', job_title: 'Backend Engineer', company_name: 'Nimbus' }],
      'GET /interviews': [{ ...base, status: 'ready', question_count: 6, answered_count: 6, average_score: 72 }],
      'POST /interviews': { ...base, status: 'generating', question_count: 0, questions: [] },
    })
    renderPage(<InterviewsPage />, { path: '/interviews', url: '/interviews' })
    expect(await screen.findByText('Average 72')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()

    const resume = await screen.findByLabelText('Resume')
    expect(screen.queryByRole('option', { name: 'draft.pdf' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Prepare questions' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a resume.')

    await userEvent.selectOptions(resume, 'r1')
    await userEvent.selectOptions(await screen.findByLabelText(/Job/), 'j1')
    await userEvent.click(screen.getByRole('button', { name: 'Prepare questions' }))
    expect(await screen.findByText('navigated away')).toBeInTheDocument()
    expect(calls(api).find((c) => c.key === 'POST /interviews')?.body).toEqual({ resume_id: 'r1', job_description_id: 'j1', question_count: 6 })
  })
})

describe('InterviewDetailPage', () => {
  it('shows progress while questions are being generated', async () => {
    mockApi({ 'GET /interviews/i1': { ...base, status: 'generating', question_count: 0, questions: [] } })
    renderDetail()
    expect(await screen.findByText(/preparing questions from your resume/)).toBeInTheDocument()
  })

  it('lets the user retry a failed generation', async () => {
    const api = mockApi({
      'GET /interviews/i1': { ...base, status: 'failed', error_message: 'The AI model service was unavailable.', question_count: 0, questions: [] },
      'POST /interviews/i1/retry': { ...base, status: 'generating', question_count: 0, questions: [] },
    })
    renderDetail()
    expect(await screen.findByText('The AI model service was unavailable.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/preparing questions/)).toBeInTheDocument()
    expect(calls(api).map((c) => c.key)).toContain('POST /interviews/i1/retry')
  })

  it('submits an answer and shows the evaluation and prep topics', async () => {
    const api = mockApi({ 'GET /interviews/i1': ready, 'PUT /interviews/i1/questions/q1/answer': answered })
    renderDetail()
    expect(await screen.findByText('How did you reduce PostgreSQL latency?')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Submit answer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('at least a few words')

    await userEvent.type(screen.getByLabelText('Your answer'), 'I added composite indexes to the slow queries.')
    await userEvent.click(screen.getByRole('button', { name: 'Submit answer' }))
    expect(await screen.findByText('Needs work')).toBeInTheDocument()
    expect(screen.getByText('No result given.')).toBeInTheDocument()
    expect(screen.getByText('Add the measured result, e.g. [X%].')).toBeInTheDocument()
    expect(screen.getByText('Scored 50/100 on a technical question.')).toBeInTheDocument()
    expect(calls(api).find((c) => c.key.startsWith('PUT'))?.body).toEqual({ answer: 'I added composite indexes to the slow queries.' })

    await userEvent.click(screen.getByRole('button', { name: 'Show model answer' }))
    expect(screen.getByText('I added indexes, cutting latency by 40%.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next question' }))
    expect(screen.getByText('Tell me about teamwork.')).toBeInTheDocument()
    expect(screen.getByLabelText('Your answer')).toHaveValue('')
  })
})
