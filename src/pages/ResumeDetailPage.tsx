import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useResume } from '../api/queries'
import { AnalysisState, RawText, Section, TextList } from '../components/Analysis'
import { ResumeAnalysisCard } from '../components/ResumeAnalysisCard'
import { Card, Chips, ConfirmButton, ErrorMessage, Loading, PageHeader, ParseStatusBadge } from '../components/ui'
import { formatBytes, formatDateTime } from '../lib/format'
import { normalizeResume, type NormalizedResume } from '../lib/normalize'

const period = (start: string | null, end: string | null) =>
  start || end ? `${start ?? '?'} – ${end ?? 'present'}` : null

function ParsedResume({ data }: { data: NormalizedResume }) {
  const { contact } = data
  return (
    <div className="space-y-6">
      <Section title="Contact">
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {(
            [
              ['Name', contact.full_name],
              ['Email', contact.email],
              ['Phone', contact.phone],
              ['Location', contact.location],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex gap-2">
              <dt className="w-20 shrink-0 text-slate-500">{label}</dt>
              <dd className="text-slate-800">{value ?? '—'}</dd>
            </div>
          ))}
        </dl>
        {contact.links.length > 0 && <p className="mt-2 break-all text-sm text-slate-600">{contact.links.join(' · ')}</p>}
      </Section>

      {data.summary && (
        <Section title="Summary">
          <p className="text-sm text-slate-700">{data.summary}</p>
        </Section>
      )}

      <Section title="Technical skills">
        <Chips items={data.skills.technical} tone="indigo" />
      </Section>
      {data.skills.soft.length > 0 && (
        <Section title="Soft skills">
          <Chips items={data.skills.soft} />
        </Section>
      )}

      <Section title="Experience">
        {data.experience.length === 0 && <p className="text-sm text-slate-500">No experience found.</p>}
        <ol className="space-y-4">
          {data.experience.map((role, index) => (
            <li key={index} className="border-l-2 border-indigo-200 pl-4">
              <p className="font-medium text-slate-900">
                {role.job_title ?? 'Role'}
                {role.company && <span className="font-normal text-slate-600"> · {role.company}</span>}
              </p>
              <p className="text-xs text-slate-500">{[period(role.start_date, role.end_date), role.location].filter(Boolean).join(' · ')}</p>
              {role.highlights.length > 0 && (
                <div className="mt-2">
                  <TextList items={role.highlights} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Education">
        {data.education.length === 0 && <p className="text-sm text-slate-500">No education found.</p>}
        <ul className="space-y-2 text-sm">
          {data.education.map((item, index) => (
            <li key={index}>
              <span className="font-medium">{[item.degree, item.field_of_study].filter(Boolean).join(', ') || 'Education'}</span>
              {item.institution && <span className="text-slate-600"> · {item.institution}</span>}
              <span className="block text-xs text-slate-500">
                {[period(item.start_date, item.end_date), item.grade].filter(Boolean).join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      {data.projects.length > 0 && (
        <Section title="Projects">
          <ul className="space-y-3 text-sm">
            {data.projects.map((project, index) => (
              <li key={index}>
                <p className="font-medium">{project.name ?? 'Project'}</p>
                {project.description && <p className="text-slate-600">{project.description}</p>}
                {project.technologies.length > 0 && (
                  <div className="mt-1">
                    <Chips items={project.technologies} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {data.certifications.length > 0 && (
        <Section title="Certifications">
          <TextList items={data.certifications.map((c) => [c.name, c.issuer, c.date].filter(Boolean).join(' · '))} />
        </Section>
      )}
    </div>
  )
}

export function ResumeDetailPage() {
  const { resumeId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const resume = useResume(resumeId)

  const reparse = useMutation({
    mutationFn: () => api.resumes.reparse(resumeId),
    onSuccess: (data) => {
      queryClient.setQueryData(keys.resume(resumeId), data)
      void queryClient.invalidateQueries({ queryKey: keys.resumes })
    },
  })
  const remove = useMutation({
    mutationFn: () => api.resumes.remove(resumeId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: keys.resume(resumeId) })
      await queryClient.invalidateQueries({ queryKey: keys.resumes })
      await queryClient.invalidateQueries({ queryKey: keys.matches })
      void navigate('/resumes')
    },
  })

  if (resume.isPending) return <Loading />
  if (resume.error) return <ErrorMessage error={resume.error} onRetry={() => void resume.refetch()} />
  const data = resume.data

  return (
    <>
      <PageHeader
        title={data.original_filename}
        description={`${data.page_count} page${data.page_count === 1 ? '' : 's'} · ${formatBytes(data.file_size_bytes)} · uploaded ${formatDateTime(data.created_at)}`}
        actions={
          <>
            {data.status === 'parsed' && (
              <Link to={`/matches?resume=${data.id}`} className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                Match with a job
              </Link>
            )}
            <ConfirmButton
              label="Delete"
              question="Delete this resume and its matches?"
              busy={remove.isPending}
              onConfirm={() => remove.mutate()}
            />
          </>
        }
      />
      <div className="space-y-4">
        <ErrorMessage error={remove.error} />
        <AnalysisState
          status={data.status}
          errorMessage={data.error_message}
          onRetry={() => reparse.mutate()}
          retrying={reparse.isPending}
          retryError={reparse.error}
        />
        <Card title="Extracted information" actions={<ParseStatusBadge status={data.status} />}>
          {data.parsed_data ? (
            <ParsedResume data={normalizeResume(data.parsed_data)} />
          ) : (
            <p className="text-sm text-slate-500">Structured data will appear here once the analysis has finished.</p>
          )}
        </Card>
        <ResumeAnalysisCard resumeId={data.id} isParsed={data.status === 'parsed'} />
        <RawText text={data.extracted_text} label="Text extracted from the PDF" />
      </div>
    </>
  )
}
