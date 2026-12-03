import { Play, Terminal } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { CopyButton } from '../../components/ui'

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'quote'; lines: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' }

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split('|').map((c) => c.trim())
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed.includes('|')) return false
  const cells = splitTableRow(trimmed)
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c))
}

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (!line.trim()) {
      i++
      continue
    }

    // Fenced code block
    const fence = line.match(/^```([\w-]*)\s*$/)
    if (fence) {
      const lang = (fence[1] || '').toLowerCase()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) i++
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') })
      continue
    }

    // Horizontal rule
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }

    // Heading
    const heading = line.match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2].trim() })
      i++
      continue
    }

    // Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]))
        i++
      }
      blocks.push({ type: 'table', headers, rows })
      continue
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''))
        i++
      }
      blocks.push({ type: 'quote', lines: quoteLines })
      continue
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''))
        i++
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''))
        i++
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    // Paragraph (absorb contiguous plain lines)
    const para: string[] = [line]
    i++
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      para.push(lines[i])
      i++
    }
    blocks.push({ type: 'paragraph', text: para.join('\n') })
  }

  return blocks
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim()
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  )
}

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  // Match inline code, bold, italic, or markdown links
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={key++}>{text.slice(lastIndex, match.index)}</Fragment>)
    }
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="rounded-[4px] bg-[var(--color-primary-4)] px-1.5 py-0.5 font-mono text-[12.5px] text-[var(--color-primary-100)]"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-[var(--color-primary-100)]">
          {renderInline(token.slice(2, -2))}
        </strong>
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {renderInline(token.slice(1, -1))}
        </em>
      )
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (linkMatch && isSafeHref(linkMatch[2])) {
        nodes.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target={linkMatch[2].startsWith('http') ? '_blank' : undefined}
            rel={linkMatch[2].startsWith('http') ? 'noreferrer noopener' : undefined}
            className="underline decoration-[var(--color-primary-44)] underline-offset-4 hover:decoration-[var(--color-primary-100)]"
          >
            {linkMatch[1]}
          </a>
        )
      } else {
        nodes.push(<Fragment key={key++}>{token}</Fragment>)
      }
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={key++}>{text.slice(lastIndex)}</Fragment>)
  }

  return nodes
}

export function AssistantMarkdown({
  content,
  compact = false,
  onRunSql,
  onOpenSql,
}: {
  content: string
  compact?: boolean
  onRunSql?: (sql: string) => void
  onOpenSql?: (sql: string) => void
}) {
  const blocks = parseBlocks(content)

  return (
    <div className={compact ? 'space-y-3 text-[16px] font-[450] leading-[1.6] text-[var(--color-primary-100)]' : 'space-y-4 text-[14.5px] leading-[1.65] text-[var(--color-primary-100)]'}>
      {blocks.map((block, idx) => {
        if (block.type === 'hr') {
          return <hr key={idx} className="border-t border-[var(--color-primary-12)]" />
        }

        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h2 key={idx} className="pt-2 text-[22px] leading-[1.25] font-semibold tracking-[-0.015em] text-[var(--color-primary-100)]">
                {renderInline(block.text)}
              </h2>
            )
          }
          if (block.level === 2) {
            return (
              <h3 key={idx} className="pt-2 text-[17px] leading-[1.3] font-semibold text-[var(--color-primary-100)]">
                {renderInline(block.text)}
              </h3>
            )
          }
          return (
            <h4 key={idx} className="pt-1 text-[14.5px] leading-[1.35] font-semibold text-[var(--color-primary-100)]">
              {renderInline(block.text)}
            </h4>
          )
        }

        if (block.type === 'paragraph') {
          return (
            <p key={idx} className="whitespace-pre-wrap break-words text-[var(--color-primary-100)]">
              {renderInline(block.text)}
            </p>
          )
        }

        if (block.type === 'quote') {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-[var(--color-primary-44)] pl-3.5 text-[var(--color-primary-60)]"
            >
              {block.lines.map((line, li) => (
                <p key={li} className="leading-[1.55]">
                  {renderInline(line)}
                </p>
              ))}
            </blockquote>
          )
        }

        if (block.type === 'ul') {
          return (
            <ul key={idx} className="list-disc space-y-1.5 pl-5 text-[var(--color-primary-100)]">
              {block.items.map((item, li) => (
                <li key={li}>{renderInline(item)}</li>
              ))}
            </ul>
          )
        }

        if (block.type === 'ol') {
          return (
            <ol key={idx} className="list-decimal space-y-1.5 pl-5 text-[var(--color-primary-100)]">
              {block.items.map((item, li) => (
                <li key={li}>{renderInline(item)}</li>
              ))}
            </ol>
          )
        }

        if (block.type === 'table') {
          return (
            <div key={idx} className="overflow-x-auto rounded-[12px] border border-[var(--color-primary-12)]">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--color-primary-12)] bg-[var(--color-primary-4)]">
                    {block.headers.map((h, hi) => (
                      <th key={hi} className="px-3.5 py-2 font-medium text-[var(--color-primary-100)]">
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-primary-12)]">
                  {block.rows.map((row, ri) => (
                    <tr key={ri}>
                      {block.headers.map((_, ci) => (
                        <td key={ci} className="px-3.5 py-2 text-[var(--color-primary-60)]">
                          {renderInline(row[ci] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }

        const isSql = block.lang === 'sql' || block.lang === 'postgres' || block.lang === 'postgresql'
        return (
          <div
            key={idx}
            className="overflow-hidden rounded-[12px] border border-[var(--color-primary-12)] bg-[var(--color-surface)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--color-primary-12)] bg-[var(--color-primary-4)] px-3.5 py-1.5">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--color-primary-60)]">
                {block.lang || 'text'}
              </span>
              <div className="flex items-center gap-1">
                {isSql && onRunSql && (
                  <button
                    type="button"
                    onClick={() => onRunSql(block.code)}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--color-primary-100)] transition-colors hover:bg-[var(--color-primary-12)]"
                  >
                    <Play size={11} strokeWidth={2} />
                    <span>Run</span>
                  </button>
                )}
                {isSql && onOpenSql && (
                  <button
                    type="button"
                    onClick={() => onOpenSql(block.code)}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--color-primary-60)] transition-colors hover:bg-[var(--color-primary-12)] hover:text-[var(--color-primary-100)]"
                  >
                    <Terminal size={11} strokeWidth={1.75} />
                    <span>SQL Editor</span>
                  </button>
                )}
                <CopyButton
                  value={block.code}
                  label={block.lang || 'snippet'}
                  className="text-[var(--color-primary-60)] hover:bg-[var(--color-primary-12)] hover:text-[var(--color-primary-100)]"
                />
              </div>
            </div>
            <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-[1.6] text-[var(--color-primary-100)]">
              <code>{block.code}</code>
            </pre>
          </div>
        )
      })}
    </div>
  )
}
