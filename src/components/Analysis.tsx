/** Shared pieces for documents analyzed by the AI in the background (resumes, job descriptions). */
import type { ReactNode } from 'react'

import type { ParseStatus } from '../api/types'
import { Button, ErrorMessage, Spinner } from './ui'

export function AnalysisState({
  status,
  errorMessage,
  onRetry,
  retrying,
  retryError,
}: {
  status: ParseStatus
  errorMessage: string | null
  onRetry: () => void
  retrying: boolean
  retryError: unknown
}) {
  if (status === 'pending' || status === 'processing') {
    return (
      <div className="flex items-center gap-3 rounded-md border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
        <Spinner />
        The AI is analyzing this document. This page updates automatically when it's done.
      </div>
    )
  }
  if (status === 'failed') {
    return (
      <div className="space-y-2">
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>Analysis failed: {errorMessage ?? 'unknown error'}</span>
          <Button variant="secondary" busy={retrying} onClick={onRetry}>
            Analyze again
          </Button>
        </div>
        <ErrorMessage error={retryError} />
      </div>
    )
  }
  return null
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {children}
    </div>
  )
}

export function TextList({ items, empty = 'None listed' }: { items: string[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-slate-500">{empty}</p>
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

export function RawText({ text, label }: { text: string; label: string }) {
  return (
    <details className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2 text-sm">
      <summary className="cursor-pointer font-medium text-slate-700">{label}</summary>
      <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap font-sans text-slate-700">{text}</pre>
    </details>
  )
}
