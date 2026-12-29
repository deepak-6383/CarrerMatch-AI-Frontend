import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useMatch } from '../api/queries'
import type { MatchResultData, RequirementEvidence, SkillMatch } from '../api/types'
import { Section } from '../components/Analysis'
import { Badge, Button, Card, ConfirmButton, ErrorMessage, Loading, PageHeader, ScoreBar, ScoreCircle } from '../components/ui'
import { capitalize, jobName, years } from '../lib/format'

const PRIORITY_TONE = { high: 'red', medium: 'amber', low: 'gray' } as const
const EVIDENCE_TONE = { supported: 'green', partial: 'amber', unsupported: 'red' } as const

function SkillList({ skills, empty }: { skills: SkillMatch[]; empty: string }) {
  if (!skills.length) return <p className="text-sm text-slate-500">{empty}</p>
  return (
    <ul className="space-y-2 text-sm">
      {skills.map((skill) => (
        <li key={`${skill.skill}-${skill.importance}`}>
          <span className="font-medium">{skill.skill}</span>{' '}
          <Badge tone={skill.importance === 'mandatory' ? 'indigo' : 'gray'}>
            {skill.importance === 'mandatory' ? 'required' : 'nice to have'}
          </Badge>
          {skill.related_resume_skill && <span className="text-slate-600"> · related: {skill.related_resume_skill}</span>}
          {skill.resume_evidence && <span className="block text-xs text-slate-500">Resume: {skill.resume_evidence}</span>}
        </li>
      ))}
    </ul>
  )
}

function EvidenceList({ items }: { items: RequirementEvidence[] }) {
  if (!items.length) return <p className="text-sm text-slate-500">None listed in the job description.</p>
  return (
    <ul className="space-y-3 text-sm">
      {items.map((item, index) => (
        <li key={index}>
          <div className="flex items-start gap-2">
            <Badge tone={EVIDENCE_TONE[item.status]}>{item.status}</Badge>
            <span>{item.requirement}</span>
          </div>
          {item.evidence && (
            <p className="mt-1 pl-2 text-xs text-slate-500">
              Evidence{item.evidence_source ? ` (${item.evidence_source})` : ''}: “{item.evidence}”
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

function MatchBreakdown({ result }: { result: MatchResultData }) {
  const { experience, education } = result
  return (
    <div className="space-y-6">
      <Card title="Score breakdown">
        <ul className="space-y-4">
          {result.components.map((component) => (
            <li key={component.key}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-medium">
                  {component.label} <span className="font-normal text-slate-500">({component.weight} points)</span>
                </span>
                <span>{component.score === null ? 'n/a' : `${Math.round(component.score)}/100`}</span>
              </div>
              <ScoreBar score={component.score} label={component.label} />
              <p className="mt-1 text-xs text-slate-500">{component.explanation}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Skills">
        <div className="grid gap-6 md:grid-cols-3">
          <Section title={`Matched (${result.matched_skills.length})`}>
            <SkillList skills={result.matched_skills} empty="No matching skills." />
          </Section>
          <Section title={`Partial (${result.partial_skills.length})`}>
            <SkillList skills={result.partial_skills} empty="None." />
          </Section>
          <Section title={`Missing (${result.missing_skills.length})`}>
            <SkillList skills={result.missing_skills} empty="Nothing missing." />
          </Section>
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Experience">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-slate-500">Required</dt>
            <dd>
              {experience.required_min_years === null
                ? 'Not specified'
                : `${experience.required_min_years}${experience.required_max_years !== null ? `–${experience.required_max_years}` : '+'} years`}
            </dd>
            <dt className="text-slate-500">Relevant</dt>
            <dd>{years(experience.relevant_years)}</dd>
            <dt className="text-slate-500">Total</dt>
            <dd>{years(experience.total_years)}</dd>
          </dl>
          {experience.roles.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-slate-600">
              {experience.roles.map((role, index) => (
                <li key={index}>
                  <Badge tone={role.is_relevant ? 'green' : 'gray'}>{role.is_relevant ? 'relevant' : 'other'}</Badge>{' '}
                  {[role.job_title, role.company].filter(Boolean).join(' · ')} ({years(role.years)}): {role.reason}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Education">
          <p className="text-sm">
            <Badge tone={education.status === 'met' ? 'green' : education.status === 'not_met' ? 'red' : 'gray'}>
              {capitalize(education.status)}
            </Badge>
          </p>
          <p className="mt-2 text-sm text-slate-600">{education.explanation}</p>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Responsibilities">
          <EvidenceList items={result.responsibilities} />
        </Card>
        <Card title="Other qualifications">
          <EvidenceList items={result.qualifications} />
        </Card>
      </div>
    </div>
  )
}

export function MatchDetailPage() {
  const { matchId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const match = useMatch(matchId)

  const recompute = useMutation({
    mutationFn: () => api.matches.compute(match.data!.resume_id, match.data!.job_description_id),
    onSuccess: (data) => {
      queryClient.setQueryData(keys.match(matchId), data)
      void queryClient.invalidateQueries({ queryKey: keys.matches })
    },
  })
  const remove = useMutation({
    mutationFn: () => api.matches.remove(matchId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: keys.match(matchId) })
      await queryClient.invalidateQueries({ queryKey: keys.matches })
      void navigate('/matches')
    },
  })

  if (match.isPending) return <Loading />
  if (match.error) return <ErrorMessage error={match.error} onRetry={() => void match.refetch()} />
  const data = match.data
  const result = data.result

  return (
    <>
      <PageHeader
        title={jobName(data)}
        description={`Resume: ${data.resume_filename}`}
        actions={
          <>
            <Button variant="secondary" busy={recompute.isPending} onClick={() => recompute.mutate()}>
              Recalculate
            </Button>
            <ConfirmButton label="Delete" question="Delete this match result?" busy={remove.isPending} onConfirm={() => remove.mutate()} />
          </>
        }
      />
      <div className="space-y-6">
        <ErrorMessage error={recompute.error ?? remove.error} />
        {data.is_stale && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            The resume or job description changed after this match was calculated. Recalculate to update it.
          </p>
        )}
        <Card>
          <div className="flex flex-wrap items-center gap-5">
            <ScoreCircle score={result.overall_score} />
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{capitalize(result.rating)} match</p>
              <p className="text-sm text-slate-600">{result.summary}</p>
            </div>
          </div>
          {result.warnings.length > 0 && (
            <ul className="mt-4 space-y-1 text-xs text-amber-700">
              {result.warnings.map((warning, index) => (
                <li key={index}>⚠ {warning}</li>
              ))}
            </ul>
          )}
        </Card>

        {result.recommendations.length > 0 && (
          <Card title="What to improve">
            <ol className="space-y-3">
              {result.recommendations.map((rec, index) => (
                <li key={index} className="flex gap-3 text-sm">
                  <Badge tone={PRIORITY_TONE[rec.priority]}>{rec.priority}</Badge>
                  <div>
                    <p>{rec.message}</p>
                    {rec.evidence && <p className="mt-0.5 text-xs text-slate-500">From the job description: “{rec.evidence}”</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        )}

        <MatchBreakdown result={result} />

        <p className="text-sm">
          <Link to={`/resumes/${data.resume_id}`} className="text-indigo-700 hover:underline">View resume</Link>
          {' · '}
          <Link to={`/jobs/${data.job_description_id}`} className="text-indigo-700 hover:underline">View job description</Link>
        </p>
      </div>
    </>
  )
}
