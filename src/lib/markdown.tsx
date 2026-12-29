/**
 * Minimal Markdown renderer for agent and assistant replies.
 *
 * Supports exactly what the backend produces: paragraphs, **bold**, "- " bullet lists (with
 * indented sub-items), "1. " numbered lists and simple | tables |. It builds React elements
 * (never raw HTML), so text from documents or the LLM cannot inject markup or scripts.
 */
import type { ReactNode } from 'react'

/** Render **bold** spans inside one line of text. */
export function renderInline(text: string, keyPrefix = 'i'): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter((part) => part !== '')
  return parts.map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={`${keyPrefix}-${index}`} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  )
}

type Block =
  | { kind: 'paragraph'; lines: string[] }
  | { kind: 'bullets'; items: { text: string; children: string[] }[] }
  | { kind: 'numbered'; items: { text: string; children: string[] }[] }
  | { kind: 'table'; header: string[]; rows: string[][] }

const BULLET = /^- (.*)$/
const NUMBERED = /^\d+\. (.*)$/
const SUB_ITEM = /^\s{2,}- (.*)$/
const TABLE_ROW = /^\|(.*)\|\s*$/
const TABLE_DIVIDER = /^\|(\s*:?-+:?\s*\|)+\s*$/

const cells = (row: string) =>
  row
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim())

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = []
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i] ?? ''
    if (!line.trim()) {
      i += 1
      continue
    }
    if (TABLE_ROW.test(line) && TABLE_DIVIDER.test(lines[i + 1] ?? '')) {
      const header = cells(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && TABLE_ROW.test(lines[i] ?? '')) {
        rows.push(cells(lines[i] ?? ''))
        i += 1
      }
      blocks.push({ kind: 'table', header, rows })
      continue
    }
    const listKind = BULLET.test(line) ? 'bullets' : NUMBERED.test(line) ? 'numbered' : null
    if (listKind) {
      const pattern = listKind === 'bullets' ? BULLET : NUMBERED
      const items: { text: string; children: string[] }[] = []
      while (i < lines.length) {
        const current = lines[i] ?? ''
        const item = pattern.exec(current)
        const sub = SUB_ITEM.exec(current)
        if (item) items.push({ text: item[1] ?? '', children: [] })
        else if (sub && items.length) items.at(-1)!.children.push(sub[1] ?? '')
        else break
        i += 1
      }
      blocks.push({ kind: listKind, items })
      continue
    }
    const paragraph: string[] = []
    while (i < lines.length) {
      const current = lines[i] ?? ''
      if (!current.trim() || BULLET.test(current) || NUMBERED.test(current) || TABLE_ROW.test(current)) break
      paragraph.push(current)
      i += 1
    }
    blocks.push({ kind: 'paragraph', lines: paragraph })
  }
  return blocks
}

function ListItems({ items }: { items: { text: string; children: string[] }[] }) {
  return items.map((item, index) => (
    <li key={index}>
      {renderInline(item.text)}
      {item.children.length > 0 && (
        <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
          {item.children.map((child, childIndex) => (
            <li key={childIndex}>{renderInline(child)}</li>
          ))}
        </ul>
      )}
    </li>
  ))
}

export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`space-y-3 leading-relaxed ${className}`}>
      {parseMarkdown(text).map((block, index) => {
        switch (block.kind) {
          case 'paragraph':
            return (
              <p key={index}>
                {block.lines.map((line, lineIndex) => (
                  <span key={lineIndex}>
                    {lineIndex > 0 && <br />}
                    {renderInline(line, `p${index}-${lineIndex}`)}
                  </span>
                ))}
              </p>
            )
          case 'bullets':
            return (
              <ul key={index} className="list-disc space-y-1 pl-5">
                <ListItems items={block.items} />
              </ul>
            )
          case 'numbered':
            return (
              <ol key={index} className="list-decimal space-y-1 pl-5">
                <ListItems items={block.items} />
              </ol>
            )
          case 'table':
            return (
              <div key={index} className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      {block.header.map((cell, cellIndex) => (
                        <th key={cellIndex} className="px-2 py-1 font-medium">
                          {renderInline(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={rowIndex} className="border-b border-slate-100 last:border-0">
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className="px-2 py-1">
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
        }
      })}
    </div>
  )
}
