import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useJobs, useMatches, useResumes } from '../api/queries'
import { Badge, Button, Card, EmptyState, ErrorMessage, Field, Loading, PageHeader, ScoreCircle, inputClass } from '../components/ui'
import { capitalize, formatDateTime, jobName } from '../lib/format'

function NewMatchCard() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const resumes = useResumes()
  const jobs = useJobs()
  const [resumeId, setResumeId] = useState(params.get('resume') ?? '')
  const [jobId, setJobId] = useState(params.get('job') ?? '')

  const compute = useMutation({
    mutationFn: () => api.matches.compute(resumeId, jobId),
    onSuccess: (match) => {
      queryClient.setQueryData(keys.match(match.id), match)
      void queryClient.invalidateQueries({ queryKey: keys.matches })
      void navigate(`/matches/${match.id}`)
    },
  })

  const readyResumes = resumes.data?.filter((r) => r.status === 'parsed') ?? []
  const readyJobs = jobs.data?.filter((j) => j.status === 'parsed') ?? []

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (resumeId && jobId) compute.mutate()
  }

  if (resumes.isPending || jobs.isPending) return <Loading />
  return (
    <Card title="New match">
      <ErrorMessage error={resumes.error ?? jobs.error} />
      {readyResumes.length === 0 || readyJobs.length === 0 ? (
        <EmptyState title="You need an analyzed resume and job description">
          <Link to="/resumes" className="text-indigo-700 underline">Upload a resume</Link> and{' '}
          <Link to="/jobs" className="text-indigo-700 underline">add a job description</Link>, then wait for the analysis to finish.
        </EmptyState>
      ) : (
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field label="Resume">
            <select className={inputClass} value={resumeId} onChange={(event) => setResumeId(event.target.value)} required>
              <option value="">Choose a resume…</option>
              {readyResumes.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.original_filename}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Job description">
            <select className={inputClass} value={jobId} onChange={(event) => setJobId(event.target.value)} required>
              <option value="">Choose a job…</option>
              {readyJobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {jobName(job)}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" busy={compute.isPending} disabled={!resumeId || !jobId}>
            {compute.isPending ? 'Matching…' : 'Calculate match'}
          </Button>
        </form>
      )}
      <div className="mt-3">
        <ErrorMessage error={compute.error} />
      </div>
    </Card>
  )
}

export function MatchesPage() {
  const matches = useMatches()
  return (
    <>
      <PageHeader
        title="Matches"
        description="Score a resume against a job description. The score combines skills (40), experience (25), semantic similarity (20) and other requirements (15), and every number comes with the evidence behind it."
      />
      <div className="space-y-6">
        <NewMatchCard />
        <Card title="Match results (best first)">
          {matches.isPending && <Loading />}
          <ErrorMessage error={matches.error} onRetry={() => void matches.refetch()} />
          {matches.data?.length === 0 && <EmptyState title="No matches yet" />}
          {!!matches.data?.length && (
            <ul className="divide-y divide-slate-100">
              {matches.data.map((match) => (
                <li key={match.id}>
                  <Link to={`/matches/${match.id}`} className="flex items-center gap-4 py-3 hover:bg-slate-50">
                    <ScoreCircle score={match.overall_score} size="small" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">{jobName(match)}</p>
                      <p className="truncate text-xs text-slate-500">
                        {match.resume_filename} · {formatDateTime(match.updated_at)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {match.is_stale && (
                        <Badge tone="amber" title="The resume or job changed after this match was calculated">
                          Outdated
                        </Badge>
                      )}
                      <Badge>{capitalize(match.rating)}</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
