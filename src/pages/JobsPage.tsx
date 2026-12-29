import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useJobs } from '../api/queries'
import { Button, Card, EmptyState, ErrorMessage, Field, Loading, PageHeader, ParseStatusBadge, inputClass } from '../components/ui'
import { formatDateTime, jobName } from '../lib/format'

// Same limits as the backend (JD_MIN_CHARS / JD_MAX_CHARS).
export const JD_MIN_CHARS = 100
export const JD_MAX_CHARS = 20000

export function validateJobForm(text: string, url: string): string | null {
  const length = text.trim().length
  if (length < JD_MIN_CHARS) return `Paste the full job description (at least ${JD_MIN_CHARS} characters; currently ${length}).`
  if (length > JD_MAX_CHARS) return `The job description is too long (maximum ${JD_MAX_CHARS} characters).`
  if (url.trim()) {
    try {
      const parsed = new URL(url.trim())
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return 'The URL must start with http:// or https://.'
    } catch {
      return 'The URL is not valid.'
    }
  }
  return null
}

function AddJobCard() {
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: api.jobs.create,
    onSuccess: () => {
      setText('')
      setUrl('')
      void queryClient.invalidateQueries({ queryKey: keys.jobs })
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.reset()
    const problem = validateJobForm(text, url)
    setLocalError(problem)
    if (!problem) create.mutate({ text: text.trim(), source_url: url.trim() || null })
  }

  const length = text.trim().length
  return (
    <Card title="Add a job description">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field
          label="Job description"
          hint={
            <span className={length > 0 && length < JD_MIN_CHARS ? 'text-amber-700' : ''}>
              {length} / {JD_MAX_CHARS} characters (minimum {JD_MIN_CHARS})
            </span>
          }
        >
          <textarea
            className={`${inputClass} min-h-48`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Paste the full job posting: title, company, requirements, responsibilities…"
          />
        </Field>
        <Field label="Job posting URL (optional)" hint="Stored for your reference only; it is never fetched.">
          <input className={inputClass} type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://…" />
        </Field>
        {localError && <ErrorMessage error={localError} />}
        <ErrorMessage error={create.error} />
        {create.isSuccess && (
          <p role="status" className="text-sm text-emerald-700">
            Added. The AI is extracting the requirements now.
          </p>
        )}
        <Button type="submit" busy={create.isPending}>
          Add job description
        </Button>
      </form>
    </Card>
  )
}

export function JobsPage() {
  const jobs = useJobs()
  return (
    <>
      <PageHeader
        title="Job descriptions"
        description="Paste job postings you're interested in. The AI extracts the required and preferred skills, experience and education, which the matching engine compares with your resume."
      />
      <div className="space-y-6">
        <AddJobCard />
        <Card title="My job descriptions">
          {jobs.isPending && <Loading />}
          <ErrorMessage error={jobs.error} onRetry={() => void jobs.refetch()} />
          {jobs.data?.length === 0 && <EmptyState title="No job descriptions yet">Paste one above.</EmptyState>}
          {!!jobs.data?.length && (
            <ul className="divide-y divide-slate-100">
              {jobs.data.map((job) => (
                <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link to={`/jobs/${job.id}`} className="font-medium text-indigo-700 hover:underline">
                      {job.status === 'parsed' ? jobName(job) : 'New job description'}
                    </Link>
                    <p className="text-xs text-slate-500">added {formatDateTime(job.created_at)}</p>
                  </div>
                  <ParseStatusBadge status={job.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
