import { Fragment, type ReactNode } from 'react'

/** Tiny, safe markdown subset: **bold**, _muted_, `code`, lists, paragraphs. No HTML injection. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|_[^_]+_|\*[^*]+\*|`[^`]+`)/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tt = m[0]
    if (tt.startsWith('**')) out.push(<strong key={k++} className="font-semibold text-ink">{tt.slice(2, -2)}</strong>)
    else if (tt.startsWith('`')) out.push(<code key={k++} className="rounded bg-paper-2 px-1 font-mono text-[12px]">{tt.slice(1, -1)}</code>)
    else out.push(<span key={k++} className="text-muted">{tt.slice(1, -1)}</span>)
    last = m.index + tt.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = text.split(/\n{2,}/)
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const lines = b.split('\n')
        if (lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[0])
          const Tag = ordered ? 'ol' : 'ul'
          return (
            <Tag key={i} className={ordered ? 'my-2 list-decimal space-y-1 pl-5' : 'my-2 list-disc space-y-1 pl-5 marker:text-faint'}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*([-*•]|\d+\.)\s+/, ''))}</li>
              ))}
            </Tag>
          )
        }
        return (
          <p key={i} className="my-2 first:mt-0 last:mb-0">
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}
