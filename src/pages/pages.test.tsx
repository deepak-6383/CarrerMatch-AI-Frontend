/** User-flow tests: real pages, real React Query and router, with `fetch` replaced by a fake backend. */
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { calls, mockApi, renderPage } from '../test/utils'
import { AgentPage } from './AgentPage'
import { ApplicationDetailPage } from './ApplicationDetailPage'
import { ApplicationsPage } from './ApplicationsPage'
import { AssistantPage } from './AssistantPage'
import { ResumesPage } from './ResumesPage'

const NOW = '2026-12-18T10:00:00Z'

const application = (overrides: Record<string, unknown> = {}) => ({
  id: 'app-1',
  job_description_id: null,
  resume_id: null,
  company_name: 'Acme Corp',
  job_title: 'Data Analyst',
  status: 'applied',
  allowed_next_statuses: ['interviewing', 'offer', 'rejected', 'withdrawn'],
  applied_on: '2026-12-10',
  follow_up_on: null,
  job_url: null,
  notes: null,
  created_at: NOW,
  updated_at: NOW,
  events: [
    { from_status: null, to_status: 'saved', note: 'Application created', created_at: NOW },
    { from_status: 'saved', to_status: 'applied', note: null, created_at: NOW },
  ],
  ...overrides,
})

describe('ResumesPage', () => {
  it('rejects a non-PDF file without calling the API', async () => {
    const api = mockApi({ 'GET /resumes': [] })
    renderPage(<ResumesPage />)
    expect(await screen.findByText('No resumes yet')).toBeInTheDocument()

    await userEvent.upload(screen.getByLabelText('Resume PDF'), new File(['x'], 'cv.docx', { type: 'application/msword' }), {
      applyAccept: false,
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Please choose a PDF file.')
    expect(calls(api).map((c) => c.key)).toEqual(['GET /resumes'])
  })

  it('uploads a PDF and shows the backend error if the upload fails', async () => {
    const api = mockApi({
      'GET /resumes': [],
      'POST /resumes': () => ({ status: 409, body: { detail: 'This resume has already been uploaded.' } }),
    })
    renderPage(<ResumesPage />)
    await screen.findByText('No resumes yet')

    await userEvent.upload(screen.getByLabelText('Resume PDF'), new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' }))

    expect(await screen.findByText('This resume has already been uploaded.')).toBeInTheDocument()
    const upload = calls(api).find((c) => c.key === 'POST /resumes')
    expect(upload?.body).toBeInstanceOf(FormData)
  })
})

describe('AssistantPage', () => {
  it('shows the answer with clickable citations and its sources', async () => {
    const api = mockApi({
      'GET /resumes': [],
      'GET /job-descriptions': [],
      'POST /assistant/ask': {
        question: 'What databases do I know?',
        answer: 'You have used PostgreSQL and Redis [1].',
        insufficient_context: false,
        sources: [
          {
            ref: 1,
            document_type: 'resume',
            document_id: 'r1',
            document_name: 'Resume: priya.pdf',
            section: 'Skills',
            excerpt: 'PostgreSQL, Redis, Docker',
            similarity: 0.71,
          },
        ],
        model: 'qwen3:4b',
        embedding_model: 'nomic-embed-text',
        warnings: [],
      },
    })
    renderPage(<AssistantPage />)

    const askButton = screen.getByRole('button', { name: 'Ask' })
    expect(askButton).toBeDisabled() // empty question
    await userEvent.type(screen.getByLabelText(/Your question/), 'What databases do I know?')
    await userEvent.click(askButton)

    expect(await screen.findByText(/You have used PostgreSQL and Redis/)).toBeInTheDocument()
    const citation = screen.getByRole('link', { name: '1' })
    expect(citation.getAttribute('href')).toMatch(/^#.+-1$/)
    expect(screen.getByText('PostgreSQL, Redis, Docker')).toBeInTheDocument()
    expect(calls(api).find((c) => c.key === 'POST /assistant/ask')?.body).toEqual({
      question: 'What databases do I know?',
      resume_id: null,
      job_description_id: null,
    })
  })
})

describe('AgentPage', () => {
  const thread = (pending: boolean) => ({
    id: 't1',
    title: 'Delete that job',
    has_pending_action: pending,
    created_at: NOW,
    updated_at: NOW,
    pending_action: pending
      ? {
          action: 'delete_job_description',
          target_id: 'j1',
          target_name: 'Data Analyst at Acme Corp',
          description: 'Delete the job description "Data Analyst at Acme Corp".',
          expires_at: NOW,
        }
      : null,
    messages: [
      { id: 'm1', role: 'user', content: 'Delete that job', created_at: NOW },
      { id: 'm2', role: 'assistant', content: '**Please confirm:** delete it?', created_at: NOW },
    ],
  })

  it('asks for confirmation and sends the decision', async () => {
    let confirmed = false
    const api = mockApi({
      'GET /agent/threads': [{ ...thread(true), messages: undefined }],
      'GET /agent/threads/t1': () => ({ body: thread(!confirmed) }),
      'POST /agent/threads/t1/confirm': () => {
        confirmed = true
        return { body: { thread_id: 't1', status: 'completed', reply: 'Done.', intent: null, pending_action: null, steps: [], data: {} } }
      },
      'GET /matches': [],
      'GET /resumes': [],
      'GET /job-descriptions': [],
    })
    renderPage(<AgentPage />, { path: '/agent', url: '/agent?thread=t1' })

    const dialog = await screen.findByRole('alertdialog', { name: 'Confirm action' })
    expect(within(dialog).getByText(/Data Analyst at Acme Corp/)).toBeInTheDocument()
    expect(screen.getByText('Please confirm:').tagName).toBe('STRONG') // assistant Markdown rendered

    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, do it' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(calls(api).find((c) => c.key === 'POST /agent/threads/t1/confirm')?.body).toEqual({ approved: true })
  })

  it('starts a new conversation from a message', async () => {
    const api = mockApi({
      'GET /agent/threads': [],
      'POST /agent/chat': {
        thread_id: 't9',
        status: 'completed',
        reply: 'You have 1 resume.',
        intent: 'list_documents',
        pending_action: null,
        steps: [{ node: 'understand', detail: 'intent=list_documents' }],
        data: {},
      },
      'GET /agent/threads/t9': {
        id: 't9',
        title: 'What have I uploaded?',
        has_pending_action: false,
        created_at: NOW,
        updated_at: NOW,
        pending_action: null,
        messages: [
          { id: 'a', role: 'user', content: 'What have I uploaded?', created_at: NOW },
          { id: 'b', role: 'assistant', content: 'You have 1 resume.', created_at: NOW },
        ],
      },
      'GET /matches': [],
      'GET /resumes': [],
      'GET /job-descriptions': [],
    })
    renderPage(<AgentPage />, { path: '/agent', url: '/agent' })

    await userEvent.click(await screen.findByRole('button', { name: 'What have I uploaded?' }))
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('You have 1 resume.')).toBeInTheDocument()
    expect(screen.getByText(/How I got this/)).toBeInTheDocument()
    expect(calls(api).find((c) => c.key === 'POST /agent/chat')?.body).toEqual({ message: 'What have I uploaded?', thread_id: null })
  })
})

describe('Applications', () => {
  it('groups applications by status on the board', async () => {
    mockApi({
      'GET /applications': [
        application(),
        application({ id: 'app-2', job_title: 'Engineer', company_name: 'Globex', status: 'rejected', allowed_next_statuses: [] }),
      ],
    })
    renderPage(<ApplicationsPage />)

    const applied = await screen.findByRole('region', { name: 'Applied' })
    expect(within(applied).getByText('Data Analyst')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Closed' })).getByText('Engineer')).toBeInTheDocument()
  })

  it('offers only the allowed next statuses and records a note', async () => {
    const api = mockApi({
      'GET /applications/app-1': application(),
      'POST /applications/app-1/status': (body: unknown) => ({
        body: application({
          status: (body as { status: string }).status,
          allowed_next_statuses: ['offer', 'rejected', 'withdrawn'],
        }),
      }),
      'GET /applications': [],
    })
    renderPage(<ApplicationDetailPage />, { path: '/applications/:applicationId', url: '/applications/app-1' })

    await screen.findByRole('heading', { name: 'Data Analyst' })
    expect(screen.queryByRole('button', { name: 'Saved' })).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Note for the history/), 'Phone screen Monday')
    await userEvent.click(screen.getByRole('button', { name: 'Interviewing' }))

    await waitFor(() =>
      expect(calls(api).find((c) => c.key === 'POST /applications/app-1/status')?.body).toEqual({
        status: 'interviewing',
        note: 'Phone screen Monday',
      }),
    )
    expect(await screen.findByRole('button', { name: 'Got an offer' })).toBeInTheDocument()
  })

  it('requires a second click to delete', async () => {
    const api = mockApi({
      'GET /applications/app-1': application(),
      'DELETE /applications/app-1': () => ({ status: 204 }),
      'GET /applications': [],
    })
    renderPage(<ApplicationDetailPage />, { path: '/applications/:applicationId', url: '/applications/app-1' })

    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(calls(api).some((c) => c.key.startsWith('DELETE'))).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(await screen.findByText('navigated away')).toBeInTheDocument()
    expect(calls(api).some((c) => c.key === 'DELETE /applications/app-1')).toBe(true)
  })
})
