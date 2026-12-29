/** A mock interview: one question at a time, answer, get feedback, then see what to prepare more. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useInterview } from '../api/queries'
import type { AnswerEvaluation, InterviewDetail, InterviewQuestionOut, PrepTopic } from '../api/types'
import { Badge, Button, Card, ConfirmButton, ErrorMessage, Loading, PageHeader, ScoreCircle, Spinner, inputClass } from '../components/ui'
import { capitalize, jobName } from '../lib/format'
import { InterviewStatusBadge } from './InterviewsPage'

const CATEGORY_LABEL: Record<InterviewQuestionOut['category'], string> = {
  technical: 'Technical',
  job_specific: 'Job-specific',
  project: 'Project',
  hr: 'HR / behavioural',
}
const STATUS_STYLE = {
  met: { icon: '✓', className: 'text-emerald-700', label: 'Met' },
  partially_met: { icon: '◐', className: 'text-amber-700', label: 'Partly met' },
  not_met: { icon: '✗', className: 'text-red-700', label: 'Not met' },
} as const
const PRIORITY_TONE = { high: 'red', medium: 'amber', low: 'gray' } as const

function Evaluation({ evaluation }: { evaluation: AnswerEvaluation }) {
  return (
    <div className="space-y-3 rounded-md border border-slate-200 p-4">
      <div className="flex items-center gap-3">
        <ScoreCircle score={evaluation.score} size="small" />
        <p className="font-semibold">{capitalize(evaluation.rating.replace('_', ' '))}</p>
      </div>
      <ul className="space-y-2 text-sm">
        {evaluation.criteria.map((c, index) => {
          const style = STATUS_STYLE[c.status]
          return (
            <li key={index}>
              <span className={`font-medium ${style.className}`}>
                <span aria-hidden>{style.icon}</span> {c.criterion}
              </span>
              <span className="sr-only"> ({style.label})</span>
              <span className="block text-slate-600">{c.feedback}</span>
              {c.answer_quote && <span className="block text-xs text-slate-500 italic">“{c.answer_quote}”</span>}
            </li>
          )
        })}
      </ul>
      {evaluation.strengths.length > 0 && (
        <div>
          <p className="text-sm font-medium">What went well</p>
          <ul className="list-disc pl-5 text-sm text-slate-700">
            {evaluation.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {evaluation.improvements.length > 0 && (
        <div>
          <p className="text-sm font-medium">How to improve</p>
          <ul className="list-disc pl-5 text-sm text-slate-700">
            {evaluation.improvements.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {evaluation.warnings.map((w, i) => (
        <p key={i} className="text-xs text-amber-700">
          ⚠ {w}
        </p>
      ))}
    </div>
  )
}

function QuestionPanel({ interview, question }: { interview: InterviewDetail; question: InterviewQuestionOut }) {
  const queryClient = useQueryClient()
  const [answer, setAnswer] = useState(question.answer ?? '')
  const [showModel, setShowModel] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const submit = useMutation({
    mutationFn: (text: string) => api.interviews.answer(interview.id, question.id, text),
    onSuccess: (updated) => {
      queryClient.setQueryData(keys.interview(interview.id), updated)
      void queryClient.invalidateQueries({ queryKey: keys.interviews, exact: true })
    },
  })

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit.reset()
    if (answer.trim().split(/\s+/).filter(Boolean).length < 3) {
      setLocalError('Write at least a few words so the answer can be evaluated.')
      return
    }
    setLocalError(null)
    submit.mutate(answer.trim())
  }

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          Question {question.position} of {interview.questions.length}
          <Badge tone="indigo">{CATEGORY_LABEL[question.category]}</Badge>
          <Badge>{question.focus}</Badge>
        </span>
      }
    >
      <div className="space-y-4">
        <p className="text-lg font-medium text-slate-900">{question.question}</p>
        {question.resume_evidence && <p className="text-xs text-slate-500">Based on your resume: “{question.resume_evidence}”</p>}
        <form onSubmit={onSubmit} className="space-y-2" noValidate>
          <label htmlFor="answer" className="block text-sm font-medium text-slate-700">
            Your answer
          </label>
          <textarea
            id="answer"
            rows={7}
            maxLength={5000}
            className={inputClass}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Answer as you would in the interview: what you did, how, and the result."
          />
          {localError && (
            <p role="alert" className="text-sm text-red-700">
              {localError}
            </p>
          )}
          <ErrorMessage error={submit.error} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" busy={submit.isPending}>
              {submit.isPending ? 'Evaluating… (up to a minute)' : question.evaluation ? 'Submit new answer' : 'Submit answer'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowModel((v) => !v)}>
              {showModel ? 'Hide model answer' : 'Show model answer'}
            </Button>
          </div>
        </form>
        {showModel && (
          <div className="rounded-md bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
            {question.suggested_answer ?? 'No model answer: the AI draft mentioned facts that are not in your resume, so it was removed.'}
            <p className="mt-2 text-xs text-indigo-700">Replace placeholders like [X%] with your real numbers.</p>
          </div>
        )}
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-600">What a strong answer covers</summary>
          <ul className="mt-2 list-disc pl-5 text-slate-700">
            {question.criteria.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </details>
        {question.evaluation && <Evaluation evaluation={question.evaluation} />}
      </div>
    </Card>
  )
}

function PrepTopics({ topics }: { topics: PrepTopic[] }) {
  return (
    <Card title="Prepare more">
      {topics.length === 0 ? (
        <p className="text-sm text-slate-600">Answer questions to see which topics need more preparation.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {topics.map((t, i) => (
            <li key={i} className="flex gap-2">
              <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority}</Badge>
              <span>
                <span className="font-medium">{t.topic}</span>
                <span className="block text-xs text-slate-600">{t.reason}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function InterviewDetailPage() {
  const { interviewId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const interview = useInterview(interviewId)
  const [current, setCurrent] = useState(0)

  const retry = useMutation({
    mutationFn: () => api.interviews.retry(interviewId),
    onSuccess: (updated) => queryClient.setQueryData(keys.interview(interviewId), updated),
  })
  const remove = useMutation({
    mutationFn: () => api.interviews.remove(interviewId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: keys.interview(interviewId) })
      void queryClient.invalidateQueries({ queryKey: keys.interviews })
      void navigate('/interviews')
    },
  })

  if (interview.isPending) return <Loading />
  if (interview.error) return <ErrorMessage error={interview.error} onRetry={() => void interview.refetch()} />
  const data = interview.data
  const question = data.questions[Math.min(current, data.questions.length - 1)]

  return (
    <div className="space-y-6">
      <PageHeader
        title={data.job_description_id ? `Interview: ${jobName(data)}` : 'General interview'}
        description={`Based on ${data.resume_filename}`}
        actions={<ConfirmButton label="Delete" question="Delete this interview?" busy={remove.isPending} onConfirm={() => remove.mutate()} />}
      />
      <Link to="/interviews" className="text-sm text-indigo-700 underline">
        ← All interviews
      </Link>
      <ErrorMessage error={remove.error ?? retry.error} />

      <div className="flex flex-wrap items-center gap-3">
        <InterviewStatusBadge interview={data} />
        {data.status === 'ready' && (
          <span className="text-sm text-slate-600">
            {data.answered_count}/{data.question_count} answered
            {data.average_score !== null && ` · average score ${data.average_score}`}
          </span>
        )}
      </div>
      {data.warnings.map((w, i) => (
        <p key={i} className="text-xs text-amber-700">
          ⚠ {w}
        </p>
      ))}

      {data.status === 'generating' && (
        <Card>
          <p className="flex items-center gap-2 text-sm text-slate-700">
            <Spinner small /> The AI is preparing questions from your resume. This takes about 1-3 minutes; this page updates by itself.
          </p>
        </Card>
      )}
      {data.status === 'failed' && (
        <Card>
          <p role="alert" className="text-sm text-red-700">
            {data.error_message}
          </p>
          <Button className="mt-3" busy={retry.isPending} onClick={() => retry.mutate()}>
            Try again
          </Button>
        </Card>
      )}

      {data.status === 'ready' && question && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <nav aria-label="Questions" className="flex flex-wrap gap-1.5">
              {data.questions.map((q, index) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrent(index)}
                  aria-current={q.id === question.id ? 'step' : undefined}
                  aria-label={`Question ${q.position}${q.evaluation ? `, scored ${q.evaluation.score}` : ''}`}
                  className={`h-8 w-8 rounded-full text-sm font-medium ${
                    q.id === question.id
                      ? 'bg-indigo-600 text-white'
                      : q.evaluation
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {q.position}
                </button>
              ))}
            </nav>
            <QuestionPanel key={question.id} interview={data} question={question} />
            <div className="flex justify-between">
              <Button variant="secondary" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>
                Previous
              </Button>
              <Button variant="secondary" disabled={question.position >= data.questions.length} onClick={() => setCurrent((c) => c + 1)}>
                Next question
              </Button>
            </div>
          </div>
          <div className="space-y-6">
            <PrepTopics topics={data.prep_topics} />
            {data.skill_gaps.length > 0 && (
              <Card title="Skills the job needs that your resume lacks">
                <p className="text-sm text-slate-700">{data.skill_gaps.join(', ')}</p>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
