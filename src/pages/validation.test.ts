import { describe, expect, it } from 'vitest'

import { experienceText } from './JobDetailPage'
import { buildApplication } from './ApplicationsPage'
import { JD_MIN_CHARS, validateJobForm } from './JobsPage'
import { validateResumeFile } from './ResumesPage'

const file = (name: string, type: string, size: number) => new File([new Uint8Array(size)], name, { type })

describe('validateResumeFile', () => {
  it('accepts a normal PDF', () => {
    expect(validateResumeFile(file('cv.pdf', 'application/pdf', 1000))).toBeNull()
  })

  it('rejects other types, empty and oversized files', () => {
    expect(validateResumeFile(file('cv.docx', 'application/msword', 1000))).toMatch(/PDF/)
    expect(validateResumeFile(file('cv.pdf', 'application/pdf', 0))).toMatch(/empty/)
    expect(validateResumeFile(file('cv.pdf', 'application/pdf', 6 * 1024 * 1024))).toMatch(/larger than 5 MB/)
  })
})

describe('validateJobForm', () => {
  const text = 'x'.repeat(JD_MIN_CHARS)
  it('requires a full job description', () => {
    expect(validateJobForm('too short', '')).toMatch(/at least 100/)
    expect(validateJobForm(text, '')).toBeNull()
  })

  it('checks the optional URL', () => {
    expect(validateJobForm(text, 'not a url')).toMatch(/not valid/)
    expect(validateJobForm(text, 'ftp://example.com')).toMatch(/http/)
    expect(validateJobForm(text, 'https://jobs.example.com/1')).toBeNull()
  })
})

describe('buildApplication', () => {
  const base = { source: 'other' as const, jobId: '', company: 'Acme', title: 'Engineer', status: 'saved' as const, appliedOn: '', followUpOn: '', url: '', notes: '' }

  it('builds a payload for a job that is not in CareerMatch', () => {
    expect(buildApplication(base, '2026-12-18')).toEqual({
      status: 'saved',
      company_name: 'Acme',
      job_title: 'Engineer',
      applied_on: null,
      follow_up_on: null,
      job_url: null,
      notes: null,
    })
  })

  it('links a saved job description', () => {
    const payload = buildApplication({ ...base, source: 'saved', jobId: 'job-1' }, '2026-12-18')
    expect(payload).toMatchObject({ job_description_id: 'job-1' })
    expect(payload).not.toHaveProperty('company_name')
  })

  it('reports missing or invalid input', () => {
    expect(buildApplication({ ...base, source: 'saved' }, '2026-12-18')).toMatch(/Choose one/)
    expect(buildApplication({ ...base, company: ' ' }, '2026-12-18')).toMatch(/company/)
    expect(buildApplication({ ...base, appliedOn: '2026-12-25' }, '2026-12-18')).toMatch(/future/)
    expect(buildApplication({ ...base, url: 'javascript:alert(1)' }, '2026-12-18')).toMatch(/http/)
  })
})

describe('experienceText', () => {
  const job = (min: number | null, max: number | null) => ({
    location: null,
    experience: { min_years: min, max_years: max, description: null },
    mandatory_skills: [],
    preferred_skills: [],
    education_requirements: [],
    responsibilities: [],
    technical_qualifications: [],
  })
  it('describes the experience range', () => {
    expect(experienceText(job(4, 6))).toBe('4–6 years')
    expect(experienceText(job(2, null))).toBe('2+ years')
    expect(experienceText(job(null, null))).toBe('Not specified')
  })
})
