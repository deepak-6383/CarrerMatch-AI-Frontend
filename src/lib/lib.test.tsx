import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { formatDate, isOverdue, jobName, todayIso, years } from './format'
import { Markdown, parseMarkdown } from './markdown'
import { normalizeJob, normalizeResume } from './normalize'

describe('format', () => {
  it('formats date-only values without shifting the day', () => {
    expect(formatDate('2026-12-18')).toMatch(/18/)
    expect(formatDate(null)).toBe('—')
  })

  it('detects overdue follow-ups relative to today', () => {
    const now = new Date(2026, 11, 18, 12)
    expect(todayIso(now)).toBe('2026-12-18')
    expect(isOverdue('2026-12-17', now)).toBe(true)
    expect(isOverdue('2026-12-18', now)).toBe(false)
    expect(isOverdue(null, now)).toBe(false)
  })

  it('names jobs from title and company', () => {
    expect(jobName({ job_title: 'Data Analyst', company_name: 'Acme' })).toBe('Data Analyst at Acme')
    expect(jobName({ job_title: null, company_name: null })).toBe('Untitled job description')
    expect(years(1)).toBe('1 year')
    expect(years(2.25)).toBe('2.3 years')
  })
})

describe('markdown', () => {
  it('parses the block types the agent produces', () => {
    const blocks = parseMarkdown(
      [
        '**Your jobs ranked:**',
        '',
        '| # | Job | Score |',
        '|---|---|---|',
        '| 1 | Data Analyst at Acme | 72/100 |',
        '',
        '1. **[high]** Learn Tableau',
        '   - From the job description: "Tableau dashboards"',
        '- Matched skills: SQL',
      ].join('\n'),
    )
    expect(blocks.map((b) => b.kind)).toEqual(['paragraph', 'table', 'numbered', 'bullets'])
    expect(blocks[1]).toMatchObject({ header: ['#', 'Job', 'Score'], rows: [['1', 'Data Analyst at Acme', '72/100']] })
    expect(blocks[2]).toMatchObject({ items: [{ text: '**[high]** Learn Tableau', children: ['From the job description: "Tableau dashboards"'] }] })
  })

  it('renders bold text and tables', () => {
    render(<Markdown text={'Score: **72/100**\n\n| Job | Score |\n|---|---|\n| Acme | 72 |'} />)
    expect(screen.getByText('72/100').tagName).toBe('STRONG')
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('never turns text into HTML', () => {
    const { container } = render(<Markdown text={'<img src=x onerror=alert(1)> **<b>bold</b>**'} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('b')).toBeNull()
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
  })
})

describe('normalize', () => {
  it('fills missing lists and fields with safe defaults', () => {
    const resume = normalizeResume({} as never)
    expect(resume.skills.technical).toEqual([])
    expect(resume.contact.email).toBeNull()
    const job = normalizeJob({ mandatory_skills: ['SQL'] } as never)
    expect(job.mandatory_skills).toEqual(['SQL'])
    expect(job.experience.min_years).toBeNull()
  })
})
