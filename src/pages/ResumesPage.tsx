import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Link } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useResumes } from '../api/queries'
import { Card, EmptyState, ErrorMessage, Loading, PageHeader, ParseStatusBadge } from '../components/ui'
import { formatDateTime } from '../lib/format'

// Same limit as the backend default (RESUME_MAX_FILE_SIZE_MB). The backend still checks everything:
// this only gives faster feedback.
export const MAX_RESUME_MB = 5

export function validateResumeFile(file: File): string | null {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) return 'Please choose a PDF file.'
  if (file.size === 0) return 'The file is empty.'
  if (file.size > MAX_RESUME_MB * 1024 * 1024) return `The file is larger than ${MAX_RESUME_MB} MB.`
  return null
}

function UploadCard() {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const upload = useMutation({
    mutationFn: api.resumes.upload,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.resumes }),
  })

  const handleFile = (file: File | undefined) => {
    if (!file) return
    upload.reset()
    const problem = validateResumeFile(file)
    setLocalError(problem)
    if (!problem) upload.mutate(file)
  }

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files?.[0])
    event.target.value = '' // allow choosing the same file again
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    handleFile(event.dataTransfer.files[0])
  }

  return (
    <Card title="Upload a resume">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-lg border-2 border-dashed px-6 py-8 text-center ${dragging ? 'border-indigo-400 bg-indigo-50' : 'border-slate-300'}`}
      >
        <p className="text-sm text-slate-600">Drag a PDF here, or</p>
        <label className="mt-2 inline-flex cursor-pointer rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {upload.isPending ? 'Uploading…' : 'Choose PDF'}
          <input
            ref={input}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={onChange}
            disabled={upload.isPending}
            aria-label="Resume PDF"
          />
        </label>
        <p className="mt-2 text-xs text-slate-500">Text-based PDF, up to {MAX_RESUME_MB} MB. Scanned images can't be read.</p>
      </div>
      <div className="mt-3 space-y-2">
        {localError && <ErrorMessage error={localError} />}
        <ErrorMessage error={upload.error} />
        {upload.isSuccess && (
          <p role="status" className="text-sm text-emerald-700">
            Uploaded <strong>{upload.data.original_filename}</strong>. The AI is analyzing it now; this usually takes under a minute.
          </p>
        )}
      </div>
    </Card>
  )
}

export function ResumesPage() {
  const resumes = useResumes()

  return (
    <>
      <PageHeader
        title="Resumes"
        description="Upload your resume as a PDF. CareerMatch extracts the text and the AI turns it into structured data (skills, experience, education) used for matching."
      />
      <div className="space-y-6">
        <UploadCard />
        <Card title="My resumes">
          {resumes.isPending && <Loading />}
          <ErrorMessage error={resumes.error} onRetry={() => void resumes.refetch()} />
          {resumes.data?.length === 0 && <EmptyState title="No resumes yet">Upload one above to get started.</EmptyState>}
          {!!resumes.data?.length && (
            <ul className="divide-y divide-slate-100">
              {resumes.data.map((resume) => (
                <li key={resume.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link to={`/resumes/${resume.id}`} className="font-medium text-indigo-700 hover:underline">
                      {resume.original_filename}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {resume.page_count} page{resume.page_count === 1 ? '' : 's'} · uploaded {formatDateTime(resume.created_at)}
                      {resume.is_user_edited && ' · edited'}
                    </p>
                  </div>
                  <ParseStatusBadge status={resume.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
