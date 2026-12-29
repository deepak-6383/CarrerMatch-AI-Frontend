/** Main dashboard and analytics (SOW Module 10). The statistics come from GET /dashboard, computed by the backend. */
import { Link } from 'react-router'

import { useApplications, useDashboard, useHealth } from '../api/queries'
import type { Activity, ApplicationStatus, DashboardData } from '../api/types'
import { Badge, Card, EmptyState, ErrorMessage, Loading, PageHeader, ScoreCircle } from '../components/ui'
import { capitalize, formatDate, formatDateTime, isOverdue, jobName } from '../lib/format'

const PIPELINE: ApplicationStatus[] = ['saved', 'applied', 'interviewing', 'offer', 'accepted', 'rejected', 'withdrawn']
const ACTIVE: ApplicationStatus[] = ['applied', 'interviewing', 'offer']
const RATINGS = ['excellent', 'good', 'fair', 'low'] as const
const ACTIVITY_ICON: Record<Activity['kind'], string> = {
  resume_uploaded: '📄',
  resume_analyzed: '🔍',
  job_added: '💼',
  match_computed: '🎯',
  application_status: '📌',
  interview_started: '🎤',
}

function StatTile({ label, value, to, detail }: { label: string; value: number | string; to: string; detail?: string }) {
  return (
    <Link to={to} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
    </Link>
  )
}

/** Horizontal bars for counts; each value is also printed, so the bars are never the only way to read it. */
function CountBars({ rows, label }: { rows: { name: string; count: number }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <ul aria-label={label} className="space-y-2 text-sm">
      {rows.map((row) => (
        <li key={row.name} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3">
          <span>{row.name}</span>
          <span className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
            <span className="block h-full rounded-full bg-indigo-500" style={{ width: `${Math.round((row.count / max) * 100)}%` }} />
          </span>
          <span className="text-right font-medium tabular-nums">{row.count}</span>
        </li>
      ))}
    </ul>
  )
}

function ServiceStatus() {
  const health = useHealth()
  if (health.isPending) return <Loading label="Checking services…" />
  const data = health.data
  const rows: { name: string; ok: boolean; detail: string }[] = [
    { name: 'API', ok: !!data?.api, detail: data?.api ? 'running' : 'not reachable' },
    {
      name: 'Database',
      ok: data?.database?.status === 'ok',
      detail: data?.database
        ? `${data.database.status}${data.database.latency_ms != null ? ` · ${Math.round(data.database.latency_ms)} ms` : ''}`
        : 'unknown',
    },
    {
      name: 'AI model (Ollama)',
      ok: data?.llm?.status === 'ok',
      detail: data?.llm ? `${data.llm.status} · ${data.llm.model}${data.llm.model_available ? '' : ' (not installed)'}` : 'unknown',
    },
  ]
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((row) => (
        <li key={row.name} className="flex items-center justify-between gap-2">
          <span>{row.name}</span>
          <Badge tone={row.ok ? 'green' : 'red'}>{row.detail}</Badge>
        </li>
      ))}
    </ul>
  )
}

function FollowUps() {
  const applications = useApplications()
  const followUps = (applications.data ?? [])
    .filter((a) => a.follow_up_on && ACTIVE.includes(a.status))
    .sort((a, b) => (a.follow_up_on ?? '').localeCompare(b.follow_up_on ?? ''))
    .slice(0, 5)
  if (applications.isPending) return <Loading />
  if (followUps.length === 0) return <p className="text-sm text-slate-500">No follow-ups scheduled for active applications.</p>
  return (
    <ul className="space-y-2 text-sm">
      {followUps.map((application) => (
        <li key={application.id} className="flex items-center justify-between gap-2">
          <Link to={`/applications/${application.id}`} className="truncate text-indigo-700 hover:underline">
            {application.job_title} · {application.company_name}
          </Link>
          <span className={isOverdue(application.follow_up_on) ? 'font-medium text-red-600' : 'text-slate-600'}>
            {formatDate(application.follow_up_on)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function Overview({ data }: { data: DashboardData }) {
  const { resumes, jobs, matches, applications, skill_gaps: gaps, interviews } = data
  const latest = resumes.latest
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Resume"
          value={latest?.quality_score != null ? `${latest.quality_score}/100` : resumes.total}
          to={latest ? `/resumes/${latest.id}` : '/resumes'}
          detail={
            latest
              ? `${latest.filename} · ${latest.quality_score != null ? `quality score${latest.quality_is_stale ? ' (outdated)' : ''}` : 'not quality-checked yet'}`
              : 'No resume uploaded'
          }
        />
        <StatTile label="Analyzed job descriptions" value={jobs.analyzed} to="/jobs" detail={`${jobs.total} added`} />
        <StatTile
          label="Average match score"
          value={matches.average_score != null ? `${matches.average_score}/100` : '—'}
          to="/matches"
          detail={`${matches.total} match${matches.total === 1 ? '' : 'es'}${matches.best ? ` · best ${matches.best.overall_score}` : ''}`}
        />
        <StatTile
          label="Interview practice"
          value={interviews.average_score != null ? `${interviews.average_score}/100` : interviews.total}
          to="/interviews"
          detail={
            interviews.average_score != null
              ? `average over ${interviews.answered_questions} answer(s)`
              : `${interviews.total} interview(s), no answers yet`
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Saved jobs" value={applications.saved} to="/applications" />
        <StatTile label="Applied" value={applications.applied} to="/applications" detail="ever submitted" />
        <StatTile label="Interviews" value={applications.interview_opportunities} to="/applications" detail="opportunities" />
        <StatTile label="Active" value={applications.active} to="/applications" detail="applied, interviewing, offer" />
        <StatTile label="Accepted" value={applications.accepted} to="/applications" />
        <StatTile label="Rejected" value={applications.rejected} to="/applications" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Recent matches" className="lg:col-span-2">
          {matches.recent.length === 0 ? (
            <p className="text-sm text-slate-500">
              No matches yet. <Link to="/matches" className="text-indigo-700 underline">Calculate one</Link>.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {matches.recent.map((match) => (
                <li key={match.id}>
                  <Link to={`/matches/${match.id}`} className="flex items-center gap-3 py-2 hover:bg-slate-50">
                    <ScoreCircle score={match.overall_score} size="small" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{jobName(match)}</p>
                      <p className="truncate text-xs text-slate-500">
                        {match.resume_filename} · {formatDateTime(match.updated_at)}
                      </p>
                    </div>
                    <Badge>{capitalize(match.rating)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Match ratings">
          <CountBars label="Matches per rating" rows={RATINGS.map((r) => ({ name: capitalize(r), count: matches.by_rating[r] ?? 0 }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Application status">
          <CountBars
            label="Applications per status"
            rows={PIPELINE.map((s) => ({ name: capitalize(s), count: applications.by_status[s] ?? 0 }))}
          />
        </Card>
        <Card title="Skill gaps">
          {gaps.gaps.length === 0 ? (
            <p className="text-sm text-slate-500">
              {gaps.jobs_compared === 0
                ? 'Match your latest resume with jobs to see which required skills are missing.'
                : 'Your latest resume covers every mandatory skill of the jobs you matched.'}
            </p>
          ) : (
            <>
              <p className="mb-3 text-xs text-slate-500">
                Mandatory skills missing from {gaps.resume_filename}, across {gaps.jobs_compared} matched job(s).
              </p>
              <ul className="space-y-2 text-sm">
                {gaps.gaps.map((gap) => (
                  <li key={gap.skill} className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{gap.skill}</span>
                    <span className="truncate text-right text-xs text-slate-500" title={gap.jobs.join(', ')}>
                      {gap.job_count} job{gap.job_count === 1 ? '' : 's'} · {gap.jobs.join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
    </>
  )
}

export function DashboardPage() {
  const dashboard = useDashboard()
  const data = dashboard.data
  const isEmpty = data && data.resumes.total === 0 && data.jobs.total === 0

  return (
    <>
      <PageHeader title="Dashboard" description="Your job search at a glance." />
      <div className="space-y-6">
        {dashboard.isPending && <Loading />}
        {dashboard.error && <ErrorMessage error={dashboard.error} onRetry={() => void dashboard.refetch()} />}
        {isEmpty && (
          <EmptyState title="Welcome to CareerMatch AI">
            Start by <Link to="/resumes" className="text-indigo-700 underline">uploading your resume</Link> and{' '}
            <Link to="/jobs" className="text-indigo-700 underline">adding a job description</Link>.
          </EmptyState>
        )}
        {data && <Overview data={data} />}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Recent activity" className="lg:col-span-2">
            {!data ? null : data.recent_activity.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.recent_activity.map((activity, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span aria-hidden>{ACTIVITY_ICON[activity.kind]}</span>
                    <Link to={activity.link} className="min-w-0 flex-1 hover:underline">
                      <span className="font-medium">{activity.title}</span>
                      {activity.detail && <span className="text-slate-600"> · {activity.detail}</span>}
                    </Link>
                    <span className="shrink-0 text-xs text-slate-500">{formatDateTime(activity.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <div className="space-y-6">
            <Card title="Upcoming follow-ups">
              <FollowUps />
            </Card>
            <Card title="Services">
              <ServiceStatus />
            </Card>
          </div>
        </div>
      </div>
    </>
  )
}
