import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'

import { ApiError } from '../api/client'
import { api } from '../api/endpoints'
import { keys, useJob } from '../api/queries'
import { AnalysisState, RawText, Section, TextList } from '../components/Analysis'
import { Button, Card, Chips, ConfirmButton, ErrorMessage, Loading, PageHeader, ParseStatusBadge } from '../components/ui'
import { formatDateTime, jobName } from '../lib/format'
import { normalizeJob, type NormalizedJob } from '../lib/normalize'

export function experienceText(data: NormalizedJob): string {
  const { min_years: min, max_years: max, description } = data.experience
  if (min !== null && max !== null) return `${min}–${max} years`
  if (min !== null) return `${min}+ years`
  if (max !== null) return `Up to ${max} years`
  return description ?? 'Not specified'
}

function Requirements({ data }: { data: NormalizedJob }) {
  return (
    <div className="space-y-6">
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-slate-500">Location</dt>
          <dd className="font-medium">{data.location ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Experience</dt>
          <dd className="font-medium">{experienceText(data)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Education</dt>
          <dd className="font-medium">{data.education_requirements.join('; ') || 'Not specified'}</dd>
        </div>
      </dl>
      <Section title="Required skills">
        <Chips items={data.mandatory_skills} tone="indigo" />
      </Section>
      <Section title="Nice-to-have skills">
        <Chips items={data.preferred_skills} />
      </Section>
      <Section title="Responsibilities">
        <TextList items={data.responsibilities} />
      </Section>
      {data.technical_qualifications.length > 0 && (
        <Section title="Other qualifications">
          <TextList items={data.technical_qualifications} />
        </Section>
      )}
    </div>
  )
}

export function JobDetailPage() {
  const { jobId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const job = useJob(jobId)

  const reparse = useMutation({
    mutationFn: () => api.jobs.reparse(jobId),
    onSuccess: (data) => {
      queryClient.setQueryData(keys.job(jobId), data)
      void queryClient.invalidateQueries({ queryKey: keys.jobs })
    },
  })
  const remove = useMutation({
    mutationFn: () => api.jobs.remove(jobId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: keys.job(jobId) })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.jobs }),
        queryClient.invalidateQueries({ queryKey: keys.matches }),
        queryClient.invalidateQueries({ queryKey: keys.applications }),
      ])
      void navigate('/jobs')
    },
  })
  const track = useMutation({
    mutationFn: () => api.applications.create({ job_description_id: jobId, status: 'saved' }),
    onSuccess: (application) => {
      void queryClient.invalidateQueries({ queryKey: keys.applications })
      void navigate(`/applications/${application.id}`)
    },
  })

  if (job.isPending) return <Loading />
  if (job.error) return <ErrorMessage error={job.error} onRetry={() => void job.refetch()} />
  const data = job.data
  // A 409 means it is already tracked: the message contains the existing application's id.
  const alreadyTracked = track.error instanceof ApiError && track.error.status === 409

  return (
    <>
      <PageHeader
        title={data.status === 'parsed' ? jobName(data) : 'Job description'}
        description={`Added ${formatDateTime(data.created_at)}${data.is_user_edited ? ' · edited' : ''}`}
        actions={
          <>
            {data.status === 'parsed' && (
              <>
                <Link to={`/matches?job=${data.id}`} className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                  Match my resume
                </Link>
                <Button variant="secondary" busy={track.isPending} onClick={() => track.mutate()}>
                  Track application
                </Button>
              </>
            )}
            <ConfirmButton label="Delete" question="Delete this job description?" busy={remove.isPending} onConfirm={() => remove.mutate()} />
          </>
        }
      />
      <div className="space-y-4">
        {alreadyTracked ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            You're already tracking this job. <Link to="/applications" className="font-medium underline">Open applications</Link>
          </p>
        ) : (
          <ErrorMessage error={track.error} />
        )}
        <ErrorMessage error={remove.error} />
        <AnalysisState
          status={data.status}
          errorMessage={data.error_message}
          onRetry={() => reparse.mutate()}
          retrying={reparse.isPending}
          retryError={reparse.error}
        />
        <Card title="Requirements" actions={<ParseStatusBadge status={data.status} />}>
          {data.parsed_data ? (
            <Requirements data={normalizeJob(data.parsed_data)} />
          ) : (
            <p className="text-sm text-slate-500">Requirements will appear here once the analysis has finished.</p>
          )}
        </Card>
        {data.source_url && (
          <p className="text-sm text-slate-600">
            Source:{' '}
            <a href={data.source_url} target="_blank" rel="noopener noreferrer" className="break-all text-indigo-700 hover:underline">
              {data.source_url}
            </a>
          </p>
        )}
        <RawText text={data.raw_text} label="Original text" />
      </div>
    </>
  )
}
