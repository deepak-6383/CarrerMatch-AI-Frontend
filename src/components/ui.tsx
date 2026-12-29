/** Small, reusable UI building blocks (Tailwind CSS). */
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

import type { ApplicationStatus, ParseStatus } from '../api/types'
import { capitalize } from '../lib/format'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-indigo-300',
  secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:text-slate-400',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
  ghost: 'text-slate-600 hover:bg-slate-100 disabled:text-slate-300',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  busy?: boolean
}

export function Button({ variant = 'primary', busy = false, className = '', children, disabled, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
    >
      {busy && <Spinner small />}
      {children}
    </button>
  )
}

export function Spinner({ small = false }: { small?: boolean }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${small ? 'h-3.5 w-3.5' : 'h-5 w-5'}`}
    />
  )
}

export function Card({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-8 text-sm text-slate-500">
      <Spinner />
      {label}
    </div>
  )
}

export function ErrorMessage({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null
  const message = error instanceof Error ? error.message : String(error)
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <span>{message}</span>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 px-6 py-10 text-center">
      <p className="font-medium text-slate-700">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  )
}

type Tone = 'gray' | 'blue' | 'green' | 'amber' | 'red' | 'indigo' | 'purple'

const TONES: Record<Tone, string> = {
  gray: 'bg-slate-100 text-slate-700',
  blue: 'bg-sky-100 text-sky-800',
  green: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-red-100 text-red-800',
  indigo: 'bg-indigo-100 text-indigo-800',
  purple: 'bg-purple-100 text-purple-800',
}

export function Badge({ tone = 'gray', children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  )
}

const PARSE_STATUS: Record<ParseStatus, { tone: Tone; label: string }> = {
  pending: { tone: 'gray', label: 'Waiting for analysis' },
  processing: { tone: 'blue', label: 'Analyzing…' },
  parsed: { tone: 'green', label: 'Ready' },
  failed: { tone: 'red', label: 'Analysis failed' },
}

export function ParseStatusBadge({ status }: { status: ParseStatus }) {
  const { tone, label } = PARSE_STATUS[status]
  return <Badge tone={tone}>{label}</Badge>
}

export const APPLICATION_TONES: Record<ApplicationStatus, Tone> = {
  saved: 'gray',
  applied: 'blue',
  interviewing: 'purple',
  offer: 'amber',
  accepted: 'green',
  rejected: 'red',
  withdrawn: 'gray',
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge tone={APPLICATION_TONES[status]}>{capitalize(status)}</Badge>
}

export function scoreTone(score: number): Tone {
  if (score >= 80) return 'green'
  if (score >= 65) return 'indigo'
  if (score >= 45) return 'amber'
  return 'red'
}

const BAR_COLORS: Record<Tone, string> = {
  gray: 'bg-slate-400',
  blue: 'bg-sky-500',
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  indigo: 'bg-indigo-500',
  purple: 'bg-purple-500',
}

export function ScoreBar({ score, label }: { score: number | null; label: string }) {
  const value = score === null ? 0 : Math.max(0, Math.min(100, score))
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={score ?? undefined}
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
    >
      {score !== null && <div className={`h-full rounded-full ${BAR_COLORS[scoreTone(value)]}`} style={{ width: `${value}%` }} />}
    </div>
  )
}

export function ScoreCircle({ score, size = 'large' }: { score: number; size?: 'large' | 'small' }) {
  const tone = scoreTone(score)
  const dimensions = size === 'large' ? 'h-20 w-20 text-2xl' : 'h-11 w-11 text-sm'
  return (
    <div
      aria-label={`Score ${score} out of 100`}
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${TONES[tone]} ${dimensions}`}
    >
      {score}
    </div>
  )
}

/** A delete (or other irreversible) button that asks for a second, explicit click. */
export function ConfirmButton({
  label,
  confirmLabel = 'Yes, delete',
  question = 'Are you sure?',
  onConfirm,
  busy = false,
}: {
  label: string
  confirmLabel?: string
  question?: string
  onConfirm: () => void
  busy?: boolean
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <Button variant="secondary" onClick={() => setAsking(true)} disabled={busy}>
        {label}
      </Button>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className="text-slate-700">{question}</span>
      <Button variant="danger" busy={busy} onClick={onConfirm}>
        {confirmLabel}
      </Button>
      <Button variant="ghost" onClick={() => setAsking(false)} disabled={busy}>
        Cancel
      </Button>
    </span>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50'

export function Chips({ items, tone = 'gray', empty = 'None' }: { items: string[]; tone?: Tone; empty?: string }) {
  if (!items.length) return <p className="text-sm text-slate-500">{empty}</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, index) => (
        <Badge key={`${item}-${index}`} tone={tone}>
          {item}
        </Badge>
      ))}
    </div>
  )
}
