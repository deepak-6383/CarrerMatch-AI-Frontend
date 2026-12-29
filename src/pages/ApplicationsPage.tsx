import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useApplications, useJobs } from '../api/queries'
import type { ApplicationCreate, ApplicationOut, ApplicationStatus } from '../api/types'
import { ApplicationStatusBadge, Button, Card, EmptyState, ErrorMessage, Field, Loading, PageHeader, inputClass } from '../components/ui'
import { formatDate, isOverdue, jobName, todayIso } from '../lib/format'

export const BOARD_COLUMNS: { title: string; statuses: ApplicationStatus[] }[] = [
  { title: 'Saved', statuses: ['saved'] },
  { title: 'Applied', statuses: ['applied'] },
  { title: 'Interviewing', statuses: ['interviewing'] },
  { title: 'Offer', statuses: ['offer'] },
  { title: 'Closed', statuses: ['accepted', 'rejected', 'withdrawn'] },
]

interface FormState {
  source: 'saved' | 'other'
  jobId: string
  company: string
  title: string
  status: 'saved' | 'applied'
  appliedOn: string
  followUpOn: string
  url: string
  notes: string
}

const EMPTY: FormState = { source: 'saved', jobId: '', company: '', title: '', status: 'saved', appliedOn: '', followUpOn: '', url: '', notes: '' }

/** Validate the form and build the API payload (the backend validates again). */
export function buildApplication(form: FormState, today: string = todayIso()): ApplicationCreate | string {
  const payload: ApplicationCreate = {
    status: form.status,
    applied_on: form.appliedOn || null,
    follow_up_on: form.followUpOn || null,
    job_url: form.url.trim() || null,
    notes: form.notes.trim() || null,
  }
  if (form.source === 'saved') {
    if (!form.jobId) return 'Choose one of your saved job descriptions.'
    payload.job_description_id = form.jobId
  } else {
    if (!form.company.trim() || !form.title.trim()) return 'Enter the company and the job title.'
    payload.company_name = form.company.trim()
    payload.job_title = form.title.trim()
  }
  if (form.appliedOn && form.appliedOn > today) return 'The application date cannot be in the future.'
  if (payload.job_url && !/^https?:\/\/\S+$/i.test(payload.job_url)) return 'The URL must start with http:// or https://.'
  return payload
}

function NewApplicationForm({ tracked, onDone }: { tracked: Set<string>; onDone: () => void }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const jobs = useJobs()
  const [form, setForm] = useState<FormState>(EMPTY)
  const [localError, setLocalError] = useState<string | null>(null)
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((previous) => ({ ...previous, [key]: value }))

  const create = useMutation({
    mutationFn: api.applications.create,
    onSuccess: (application) => {
      void queryClient.invalidateQueries({ queryKey: keys.applications })
      onDone()
      void navigate(`/applications/${application.id}`)
    },
  })

  const available = (jobs.data ?? []).filter((job) => job.status === 'parsed' && !tracked.has(job.id))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.reset()
    const result = buildApplication(form)
    if (typeof result === 'string') {
      setLocalError(result)
      return
    }
    setLocalError(null)
    create.mutate(result)
  }

  return (
    <Card title="Track a new application">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="sr-only">Job source</legend>
          <label className="flex items-center gap-2">
            <input type="radio" checked={form.source === 'saved'} onChange={() => set('source', 'saved')} /> One of my saved jobs
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={form.source === 'other'} onChange={() => set('source', 'other')} /> Another job
          </label>
        </fieldset>
        {form.source === 'saved' ? (
          <Field label="Job description" hint={available.length === 0 ? 'No analyzed job descriptions left to track.' : undefined}>
            <select className={inputClass} value={form.jobId} onChange={(event) => set('jobId', event.target.value)}>
              <option value="">Choose a job…</option>
              {available.map((job) => (
                <option key={job.id} value={job.id}>
                  {jobName(job)}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Company">
              <input className={inputClass} value={form.company} maxLength={200} onChange={(event) => set('company', event.target.value)} />
            </Field>
            <Field label="Job title">
              <input className={inputClass} value={form.title} maxLength={200} onChange={(event) => set('title', event.target.value)} />
            </Field>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Status">
            <select className={inputClass} value={form.status} onChange={(event) => set('status', event.target.value as FormState['status'])}>
              <option value="saved">Saved (not applied yet)</option>
              <option value="applied">Applied</option>
            </select>
          </Field>
          <Field label="Applied on" hint="Defaults to today when status is Applied">
            <input className={inputClass} type="date" max={todayIso()} value={form.appliedOn} onChange={(event) => set('appliedOn', event.target.value)} />
          </Field>
          <Field label="Follow up on">
            <input className={inputClass} type="date" value={form.followUpOn} onChange={(event) => set('followUpOn', event.target.value)} />
          </Field>
        </div>
        <Field label="Job posting URL (optional)">
          <input className={inputClass} type="url" value={form.url} maxLength={2000} onChange={(event) => set('url', event.target.value)} />
        </Field>
        <Field label="Notes (optional)">
          <textarea className={`${inputClass} min-h-20`} value={form.notes} maxLength={5000} onChange={(event) => set('notes', event.target.value)} />
        </Field>
        {localError && <ErrorMessage error={localError} />}
        <ErrorMessage error={create.error} />
        <div className="flex gap-2">
          <Button type="submit" busy={create.isPending}>
            Save application
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  )
}

function ApplicationCard({ application }: { application: ApplicationOut }) {
  const overdue = isOverdue(application.follow_up_on) && ['applied', 'interviewing', 'offer'].includes(application.status)
  return (
    <Link
      to={`/applications/${application.id}`}
      className="block rounded-md border border-slate-200 bg-white p-3 text-sm shadow-sm hover:border-indigo-300"
    >
      <p className="font-medium text-slate-900">{application.job_title}</p>
      <p className="text-slate-600">{application.company_name}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        {application.status !== 'saved' && <ApplicationStatusBadge status={application.status} />}
        {application.applied_on && <span>Applied {formatDate(application.applied_on)}</span>}
        {application.follow_up_on && (
          <span className={overdue ? 'font-medium text-red-600' : ''}>
            Follow up {formatDate(application.follow_up_on)}
            {overdue && ' (overdue)'}
          </span>
        )}
      </div>
    </Link>
  )
}

export function ApplicationsPage() {
  const applications = useApplications()
  const [adding, setAdding] = useState(false)
  const tracked = new Set((applications.data ?? []).flatMap((a) => (a.job_description_id ? [a.job_description_id] : [])))

  return (
    <>
      <PageHeader
        title="Applications"
        description="Track where each application stands. Status changes follow the hiring process (saved → applied → interviewing → offer) and every change is kept in the history."
        actions={!adding && <Button onClick={() => setAdding(true)}>Track application</Button>}
      />
      <div className="space-y-6">
        {adding && <NewApplicationForm tracked={tracked} onDone={() => setAdding(false)} />}
        {applications.isPending && <Loading />}
        <ErrorMessage error={applications.error} onRetry={() => void applications.refetch()} />
        {applications.data?.length === 0 && !adding && (
          <EmptyState title="No applications tracked yet">
            Click “Track application”, or open a job description and choose “Track application”.
          </EmptyState>
        )}
        {!!applications.data?.length && (
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
            {BOARD_COLUMNS.map((column) => {
              const items = applications.data.filter((a) => column.statuses.includes(a.status))
              return (
                <section key={column.title} aria-label={column.title} className="rounded-lg bg-slate-100 p-3">
                  <h2 className="mb-3 text-sm font-semibold text-slate-700">
                    {column.title} <span className="font-normal text-slate-500">({items.length})</span>
                  </h2>
                  <div className="space-y-2">
                    {items.map((application) => (
                      <ApplicationCard key={application.id} application={application} />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
