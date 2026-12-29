import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useApplication } from '../api/queries'
import type { ApplicationDetail, ApplicationStatus, ApplicationUpdate } from '../api/types'
import { ApplicationStatusBadge, Button, Card, ConfirmButton, ErrorMessage, Field, Loading, PageHeader, inputClass } from '../components/ui'
import { capitalize, formatDate, formatDateTime, todayIso } from '../lib/format'

const STATUS_ACTIONS: Record<ApplicationStatus, string> = {
  saved: 'Saved',
  applied: 'Mark as applied',
  interviewing: 'Interviewing',
  offer: 'Got an offer',
  accepted: 'Accepted the offer',
  rejected: 'Rejected',
  withdrawn: 'Withdraw',
}

function StatusCard({ application }: { application: ApplicationDetail }) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const change = useMutation({
    mutationFn: (status: ApplicationStatus) => api.applications.changeStatus(application.id, status, note.trim() || null),
    onSuccess: (data) => {
      setNote('')
      queryClient.setQueryData(keys.application(application.id), data)
      void queryClient.invalidateQueries({ queryKey: keys.applications })
    },
  })
  const next = application.allowed_next_statuses

  return (
    <Card title="Status" actions={<ApplicationStatusBadge status={application.status} />}>
      {next.length === 0 ? (
        <p className="text-sm text-slate-600">This application is closed ({application.status}). No further status changes.</p>
      ) : (
        <div className="space-y-3">
          <Field label="Note for the history (optional)">
            <input
              className={inputClass}
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. Phone screen booked for Monday"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            {next.map((status) => (
              <Button
                key={status}
                variant={status === 'rejected' || status === 'withdrawn' ? 'secondary' : 'primary'}
                busy={change.isPending && change.variables === status}
                disabled={change.isPending}
                onClick={() => change.mutate(status)}
              >
                {STATUS_ACTIONS[status]}
              </Button>
            ))}
          </div>
          <ErrorMessage error={change.error} />
        </div>
      )}
      <h3 className="mt-6 mb-2 text-sm font-semibold text-slate-700">History</h3>
      <ol className="space-y-2 border-l-2 border-slate-200 pl-4 text-sm">
        {application.events.map((event, index) => (
          <li key={index}>
            <span className="font-medium">{event.from_status ? `${capitalize(event.from_status)} → ${capitalize(event.to_status)}` : `Created as ${event.to_status}`}</span>
            <span className="text-xs text-slate-500"> · {formatDateTime(event.created_at)}</span>
            {event.note && <p className="text-slate-600">{event.note}</p>}
          </li>
        ))}
      </ol>
    </Card>
  )
}

function DetailsForm({ application, onSaved }: { application: ApplicationDetail; onSaved: () => void }) {
  const queryClient = useQueryClient()
  const [appliedOn, setAppliedOn] = useState(application.applied_on ?? '')
  const [followUpOn, setFollowUpOn] = useState(application.follow_up_on ?? '')
  const [url, setUrl] = useState(application.job_url ?? '')
  const [notes, setNotes] = useState(application.notes ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: (payload: ApplicationUpdate) => api.applications.update(application.id, payload),
    onSuccess: (data) => {
      onSaved()
      queryClient.setQueryData(keys.application(application.id), data)
      void queryClient.invalidateQueries({ queryKey: keys.applications })
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.reset()
    if (appliedOn && appliedOn > todayIso()) return setLocalError('The application date cannot be in the future.')
    if (url.trim() && !/^https?:\/\/\S+$/i.test(url.trim())) return setLocalError('The URL must start with http:// or https://.')
    setLocalError(null)
    // Empty fields are sent as null, which clears them.
    save.mutate({
      applied_on: appliedOn || null,
      follow_up_on: followUpOn || null,
      job_url: url.trim() || null,
      notes: notes.trim() || null,
    })
  }

  return (
    <Card title="Details">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Applied on">
            <input className={inputClass} type="date" max={todayIso()} value={appliedOn} onChange={(event) => setAppliedOn(event.target.value)} />
          </Field>
          <Field label="Follow up on">
            <input className={inputClass} type="date" value={followUpOn} onChange={(event) => setFollowUpOn(event.target.value)} />
          </Field>
        </div>
        <Field label="Job posting URL">
          <input className={inputClass} type="url" value={url} maxLength={2000} onChange={(event) => setUrl(event.target.value)} />
        </Field>
        <Field label="Notes">
          <textarea className={`${inputClass} min-h-28`} value={notes} maxLength={5000} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        {localError && <ErrorMessage error={localError} />}
        <ErrorMessage error={save.error} />
        <Button type="submit" busy={save.isPending}>
          Save details
        </Button>
      </form>
    </Card>
  )
}

export function ApplicationDetailPage() {
  const { applicationId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const application = useApplication(applicationId)
  const [savedAt, setSavedAt] = useState<string | null>(null)

  const remove = useMutation({
    mutationFn: () => api.applications.remove(applicationId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: keys.application(applicationId) })
      await queryClient.invalidateQueries({ queryKey: keys.applications })
      void navigate('/applications')
    },
  })

  if (application.isPending) return <Loading />
  if (application.error) return <ErrorMessage error={application.error} onRetry={() => void application.refetch()} />
  const data = application.data

  return (
    <>
      <PageHeader
        title={data.job_title}
        description={`${data.company_name} · tracked since ${formatDate(data.created_at)}${data.applied_on ? ` · applied ${formatDate(data.applied_on)}` : ''}`}
        actions={
          <>
            {data.job_description_id && (
              <Link to={`/jobs/${data.job_description_id}`} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                View job description
              </Link>
            )}
            <ConfirmButton
              label="Delete"
              question="Delete this application and its history?"
              busy={remove.isPending}
              onConfirm={() => remove.mutate()}
            />
          </>
        }
      />
      <ErrorMessage error={remove.error} />
      <div className="grid gap-6 lg:grid-cols-2">
        <StatusCard application={data} />
        {/* key: reset the form when the saved data changes */}
        <div className="space-y-2">
          <DetailsForm key={data.updated_at} application={data} onSaved={() => setSavedAt(new Date().toISOString())} />
          {savedAt && (
            <p role="status" className="text-sm text-emerald-700">
              Details saved at {formatDateTime(savedAt)}.
            </p>
          )}
        </div>
      </div>
    </>
  )
}
