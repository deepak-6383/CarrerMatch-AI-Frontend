import { useMutation } from '@tanstack/react-query'
import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { api } from '../api/endpoints'
import { useJobs, useResumes } from '../api/queries'
import type { AssistantAnswer } from '../api/types'
import { Badge, Button, Card, ErrorMessage, Field, PageHeader, inputClass } from '../components/ui'
import { jobName } from '../lib/format'

export const QUESTION_MIN = 3
export const QUESTION_MAX = 1000

const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g

/** Turn "[1]" / "[2, 3]" in the answer into links to the matching sources. */
export function withCitations(text: string, anchorPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(CITATION)) {
    const index = match.index ?? 0
    if (index > last) nodes.push(text.slice(last, index))
    const refs = (match[1] ?? '').split(',').map((ref) => ref.trim())
    nodes.push(
      <sup key={`${index}`} className="mx-0.5 text-xs">
        [
        {refs.map((ref, i) => (
          <span key={ref}>
            {i > 0 && ','}
            <a href={`#${anchorPrefix}-${ref}`} className="text-indigo-700 hover:underline">
              {ref}
            </a>
          </span>
        ))}
        ]
      </sup>,
    )
    last = index + match[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

const SOURCE_LABEL = { resume: 'Resume', job_description: 'Job', match_analysis: 'Match analysis' } as const

function AnswerCard({ answer }: { answer: AssistantAnswer }) {
  const anchor = useId().replaceAll(':', '')
  return (
    <Card>
      <p className="mb-3 text-sm font-medium text-slate-500">You asked: {answer.question}</p>
      <div className={`space-y-2 whitespace-pre-line text-slate-800 ${answer.insufficient_context ? 'italic text-slate-600' : ''}`}>
        {withCitations(answer.answer, anchor)}
      </div>
      {!!answer.warnings?.length && (
        <ul className="mt-3 text-xs text-amber-700">
          {answer.warnings?.map((warning, index) => (
            <li key={index}>⚠ {warning}</li>
          ))}
        </ul>
      )}
      {answer.sources.length > 0 && (
        <details className="mt-4 text-sm" open={!answer.insufficient_context}>
          <summary className="cursor-pointer font-medium text-slate-700">Sources ({answer.sources.length})</summary>
          <ol className="mt-2 space-y-2">
            {answer.sources.map((source) => (
              <li key={source.ref} id={`${anchor}-${source.ref}`} className="rounded-md bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">[{source.ref}]</span>{' '}
                  <Badge>{SOURCE_LABEL[source.document_type]}</Badge> {source.document_name}
                  {source.section && ` · ${source.section}`}
                </p>
                <p className="mt-1 whitespace-pre-line text-slate-700">{source.excerpt}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
      <p className="mt-3 text-xs text-slate-400">
        {answer.model ? `Answered by ${answer.model} from your documents only.` : 'Answered without the AI model (no relevant documents found).'}
      </p>
    </Card>
  )
}

export function AssistantPage() {
  const resumes = useResumes()
  const jobs = useJobs()
  const [question, setQuestion] = useState('')
  const [resumeId, setResumeId] = useState('')
  const [jobId, setJobId] = useState('')
  const [answers, setAnswers] = useState<AssistantAnswer[]>([])

  const ask = useMutation({
    mutationFn: api.assistant.ask,
    onSuccess: (answer) => {
      setAnswers((previous) => [answer, ...previous])
      setQuestion('')
    },
  })

  const trimmed = question.trim()
  const tooShort = trimmed.length < QUESTION_MIN

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (tooShort || trimmed.length > QUESTION_MAX) return
    ask.mutate({ question: trimmed, resume_id: resumeId || null, job_description_id: jobId || null })
  }

  return (
    <>
      <PageHeader
        title="Career assistant"
        description="Ask questions about your resumes and saved jobs. Answers come only from your documents, with numbered sources. If your documents don't contain the answer, the assistant says so instead of guessing."
      />
      <div className="space-y-6">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Your question" hint={`${trimmed.length} / ${QUESTION_MAX}`}>
              <textarea
                className={`${inputClass} min-h-24`}
                value={question}
                maxLength={QUESTION_MAX}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="e.g. What experience do I have with PostgreSQL? Which skills does the Nimbus job require that I'm missing?"
              />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Limit to resume (optional)">
                <select className={inputClass} value={resumeId} onChange={(event) => setResumeId(event.target.value)}>
                  <option value="">All my resumes</option>
                  {resumes.data?.map((resume) => (
                    <option key={resume.id} value={resume.id}>
                      {resume.original_filename}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Limit to job (optional)">
                <select className={inputClass} value={jobId} onChange={(event) => setJobId(event.target.value)}>
                  <option value="">All my jobs</option>
                  {jobs.data?.map((job) => (
                    <option key={job.id} value={job.id}>
                      {jobName(job)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <ErrorMessage error={ask.error} />
            <Button type="submit" busy={ask.isPending} disabled={tooShort}>
              {ask.isPending ? 'Thinking… (can take up to a minute)' : 'Ask'}
            </Button>
          </form>
        </Card>
        {answers.map((answer, index) => (
          <AnswerCard key={answers.length - index} answer={answer} />
        ))}
      </div>
    </>
  )
}
