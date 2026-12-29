/** Interview preparation (SOW Module 9): start a mock interview and see earlier ones. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useInterviews, useJobs, useResumes } from '../api/queries'
import type { InterviewCreate, InterviewSummary } from '../api/types'
import { Badge, Button, Card, EmptyState, ErrorMessage, Field, Loading, PageHeader, inputClass, scoreTone } from '../components/ui'
import { formatDateTime, jobName } from '../lib/format'

export const MIN_QUESTIONS = 3
export const MAX_QUESTIONS = 10

/** Validate the form and build the API payload (the backend validates again). */
export function buildInterview(resumeId: string, jobId: string, count: number): InterviewCreate | string {
  if (!resumeId) return 'Choose a resume.'
  if (!Number.isInteger(count) || count < MIN_QUESTIONS || count > MAX_QUESTIONS)
    return `Choose between ${MIN_QUESTIONS} and ${MAX_QUESTIONS} questions.`
  return { resume_id: resumeId, job_description_id: jobId || null, question_count: count }
}

export function InterviewStatusBadge({ interview }: { interview: Pick<InterviewSummary, 'status' | 'answered_count' | 'question_count'> }) {
  if (interview.status === 'generating') return <Badge tone="blue">Preparing questions…</Badge>
  if (interview.status === 'failed') return <Badge tone="red">Failed</Badge>
  if (interview.answered_count === 0) return <Badge>Not started</Badge>
  if (interview.answered_count < interview.question_count) return <Badge tone="amber">In progress</Badge>
  return <Badge tone="green">Completed</Badge>
}

function NewInterviewForm() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const resumes = useResumes()
  const jobs = useJobs()
  const [resumeId, setResumeId] = useState('')
  const [jobId, setJobId] = useState('')
  const [count, setCount] = useState(6)
  const [localError, setLocalError] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: api.interviews.create,
    onSuccess: (interview) => {
      queryClient.setQueryData(keys.interview(interview.id), interview)
      void queryClient.invalidateQueries({ queryKey: keys.interviews })
      void navigate(`/interviews/${interview.id}`)
    },
  })

  const parsedResumes = (resumes.data ?? []).filter((r) => r.status === 'parsed')
  const parsedJobs = (jobs.data ?? []).filter((j) => j.status === 'parsed')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.reset()
    const result = buildInterview(resumeId, jobId, count)
    if (typeof result === 'string') {
      setLocalError(result)
      return
    }
    setLocalError(null)
    create.mutate(result)
  }

  return (
    <Card title="Start a mock interview">
      {resumes.isPending ? (
        <Loading />
      ) : parsedResumes.length === 0 ? (
        <p className="text-sm text-slate-600">
          Upload a resume first: questions are built from it. <Link to="/resumes" className="text-indigo-700 underline">Go to resumes</Link>
        </p>
      ) : (
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-3" noValidate>
          <Field label="Resume">
            <select className={inputClass} value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
              <option value="">Choose a resume…</option>
              {parsedResumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.original_filename}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Job (optional)" hint="Adds job-specific questions and the job's skill gaps.">
            <select className={inputClass} value={jobId} onChange={(e) => setJobId(e.target.value)}>
              <option value="">General interview</option>
              {parsedJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {jobName(j)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Number of questions">
            <input
              type="number"
              className={inputClass}
              min={MIN_QUESTIONS}
              max={MAX_QUESTIONS}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </Field>
          <div className="space-y-2 md:col-span-3">
            {localError && (
              <p role="alert" className="text-sm text-red-700">
                {localError}
              </p>
            )}
            <ErrorMessage error={create.error} />
            <Button type="submit" busy={create.isPending}>
              Prepare questions
            </Button>
            <p className="text-xs text-slate-500">The AI prepares the questions in the background; this takes about 1-3 minutes.</p>
          </div>
        </form>
      )}
    </Card>
  )
}

export function InterviewsPage() {
  const interviews = useInterviews()
  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview preparation"
        description="Practise with questions built from your resume (and a job), get each answer evaluated, and see what to prepare more."
      />
      <NewInterviewForm />
      <Card title="Your interviews">
        {interviews.isPending ? (
          <Loading />
        ) : interviews.error ? (
          <ErrorMessage error={interviews.error} onRetry={() => void interviews.refetch()} />
        ) : interviews.data.length === 0 ? (
          <EmptyState title="No interviews yet">Start one above.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {interviews.data.map((interview) => (
              <li key={interview.id}>
                <Link to={`/interviews/${interview.id}`} className="flex flex-wrap items-center gap-3 py-3 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">
                      {interview.job_description_id ? jobName(interview) : 'General interview'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {interview.resume_filename} · {formatDateTime(interview.created_at)} · {interview.answered_count}/{interview.question_count} answered
                    </p>
                  </div>
                  {interview.average_score !== null && (
                    <Badge tone={scoreTone(interview.average_score)}>Average {interview.average_score}</Badge>
                  )}
                  <InterviewStatusBadge interview={interview} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
