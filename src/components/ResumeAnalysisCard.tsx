/** AI Resume Analyzer report (SOW Module 2), shown on the resume detail page. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api/endpoints'
import { keys, useResumeAnalysis } from '../api/queries'
import type { ResumeAnalysisData } from '../api/types'
import { capitalize, formatDateTime } from '../lib/format'
import { Section } from './Analysis'
import { Badge, Button, Card, ErrorMessage, Loading, ScoreBar, ScoreCircle } from './ui'

const PRIORITY_TONE = { high: 'red', medium: 'amber', low: 'gray' } as const
const ISSUE_LABEL = {
  weak_opening: 'weak opening',
  too_short: 'too short',
  too_long: 'too long',
  no_metric: 'no measurable result',
} as const

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard can be blocked (e.g. insecure context); the text is still selectable.
    }
  }
  return (
    <Button variant="ghost" onClick={() => void copy()} className="px-2 py-1 text-xs">
      {copied ? 'Copied' : 'Copy'}
    </Button>
  )
}

export function AnalysisReport({ result }: { result: ResumeAnalysisData }) {
  const ai = result.ai_review
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-5">
        <ScoreCircle score={result.overall_score} />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold">{capitalize(result.rating)}</p>
          <p className="text-sm text-slate-600">{result.summary}</p>
        </div>
      </div>
      {result.warnings.length > 0 && (
        <ul className="space-y-1 text-xs text-amber-700">
          {result.warnings.map((warning, index) => (
            <li key={index}>⚠ {warning}</li>
          ))}
        </ul>
      )}

      <Section title="Score breakdown">
        <ul className="space-y-3">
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
      </Section>

      {result.recommendations.length > 0 && (
        <Section title="What to improve">
          <ol className="space-y-2">
            {result.recommendations.map((rec, index) => (
              <li key={index} className="flex gap-3 text-sm">
                <Badge tone={PRIORITY_TONE[rec.priority]}>{rec.priority}</Badge>
                <span>{rec.message}</span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {ai?.suggested_summary && (
        <Section title="Suggested professional summary">
          <div className="flex items-start gap-2 rounded-md bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
            <p className="flex-1">{ai.suggested_summary}</p>
            <CopyButton text={ai.suggested_summary} />
          </div>
        </Section>
      )}

      {ai && ai.bullet_rewrites.length > 0 && (
        <Section title="Stronger bullet points">
          <p className="mb-2 text-xs text-slate-500">Replace placeholders like [X%] with your real numbers before using them.</p>
          <ul className="space-y-3">
            {ai.bullet_rewrites.map((rewrite, index) => (
              <li key={index} className="rounded-md border border-slate-200 p-3 text-sm">
                <p className="text-slate-500 line-through decoration-slate-300">{rewrite.original}</p>
                <div className="mt-1 flex items-start gap-2">
                  <p className="flex-1 font-medium text-slate-900">{rewrite.improved}</p>
                  <CopyButton text={rewrite.improved} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{rewrite.reason}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {result.bullet_issues.length > 0 && (
        <Section title={`Bullet points to review (${result.bullet_issues.length})`}>
          <ul className="space-y-2 text-sm">
            {result.bullet_issues.map((issue, index) => (
              <li key={index}>
                <span className="text-slate-800">{issue.text}</span>
                <span className="block text-xs text-slate-500">
                  {issue.role} · {issue.issues.map((i) => ISSUE_LABEL[i]).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {ai && ai.strengths.length > 0 && (
        <Section title="Strengths">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {ai.strengths.map((strength, index) => (
              <li key={index}>{strength}</li>
            ))}
          </ul>
        </Section>
      )}

      {(result.projects.some((p) => p.issues.length > 0) || (ai?.project_suggestions.length ?? 0) > 0) && (
        <Section title="Projects">
          <ul className="space-y-3 text-sm">
            {result.projects.map((project) => {
              const suggestions = ai?.project_suggestions.filter((s) => s.project === project.name) ?? []
              if (!project.issues.length && !suggestions.length) return null
              return (
                <li key={project.name}>
                  <p className="font-medium">{project.name}</p>
                  <ul className="list-disc pl-5 text-slate-600">
                    {project.issues.map((issue, index) => (
                      <li key={index}>{issue}</li>
                    ))}
                    {suggestions.map((s, index) => (
                      <li key={`ai-${index}`} className="text-indigo-800">
                        {s.suggestion}
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      <Section title="Experience and skills">
        <ul className="space-y-1 text-sm text-slate-700">
          <li>
            {result.experience.role_count} role(s)
            {result.experience.total_years !== null ? `, about ${result.experience.total_years} years` : ''} ·{' '}
            {result.experience.quantified_bullets} of {result.experience.total_bullets} bullet points have a measurable result
          </li>
          {result.experience.roles_without_dates.length > 0 && (
            <li>Missing dates: {result.experience.roles_without_dates.join(', ')}</li>
          )}
          {result.experience.roles_with_few_bullets.length > 0 && (
            <li>Few bullet points: {result.experience.roles_with_few_bullets.join(', ')}</li>
          )}
          <li>
            Technical skills ({result.technical_skills.length}): {result.technical_skills.join(', ') || 'none found'}
          </li>
          <li>Soft skills: {result.soft_skills.join(', ') || 'none found'}</li>
        </ul>
      </Section>

      <Section title="Sections">
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {result.sections.map((section) => (
            <li key={section.key} className="flex items-center gap-2">
              <span aria-hidden className={section.present ? 'text-emerald-600' : section.importance === 'optional' ? 'text-slate-400' : 'text-red-600'}>
                {section.present ? '✓' : '✗'}
              </span>
              <span>{section.label}</span>
              {!section.present && <span className="text-xs text-slate-500">({section.importance})</span>}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

export function ResumeAnalysisCard({ resumeId, isParsed }: { resumeId: string; isParsed: boolean }) {
  const queryClient = useQueryClient()
  const analysis = useResumeAnalysis(resumeId, isParsed)
  const analyze = useMutation({
    mutationFn: () => api.resumes.analyze(resumeId),
    onSuccess: (data) => queryClient.setQueryData(keys.resumeAnalysis(resumeId), data),
  })

  if (!isParsed) return null
  const data = analysis.data
  return (
    <Card
      title="Resume quality analysis"
      actions={
        <Button busy={analyze.isPending} onClick={() => analyze.mutate()} variant={data ? 'secondary' : 'primary'}>
          {analyze.isPending ? 'Analyzing… (up to a minute)' : data ? 'Analyze again' : 'Analyze my resume'}
        </Button>
      }
    >
      <div className="space-y-3">
        <ErrorMessage error={analysis.error ?? analyze.error} />
        {analysis.isPending && <Loading />}
        {data === null && !analyze.isPending && (
          <p className="text-sm text-slate-600">
            Get a score, missing sections, weak bullet points and AI-written improvement suggestions based on your resume.
          </p>
        )}
        {data && (
          <>
            {data.is_stale && (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                The resume changed after this analysis. Analyze again to update it.
              </p>
            )}
            <p className="text-xs text-slate-400">
              Analyzed {formatDateTime(data.updated_at)}
              {data.model ? ` · suggestions by ${data.model}, checked against your resume` : ''}
            </p>
            <AnalysisReport result={data.result} />
          </>
        )}
      </div>
    </Card>
  )
}
