/** Local analysis of the creator's own captions → a configurable writing-style profile. */
import type { WritingStyle } from '@/data/schema'
import { avg, nowIso, round } from './utils'

const EMOJI_RE = /\p{Extended_Pictographic}/gu

export function analyzeWritingStyle(samples: string[]): WritingStyle {
  const clean = samples.map((s) => s.trim()).filter(Boolean)
  const emojis: Record<string, number> = {}
  const openers: Record<string, number> = {}
  const closers: Record<string, number> = {}
  let czech = 0
  for (const s of clean) {
    for (const e of s.match(EMOJI_RE) ?? []) emojis[e] = (emojis[e] ?? 0) + 1
    const first = s.split(/\n/)[0].replace(EMOJI_RE, '').trim().split(/\s+/).slice(0, 3).join(' ')
    if (first) openers[first] = (openers[first] ?? 0) + 1
    const lines = s.split(/\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    const last = lines[lines.length - 1]
    if (last && last.length < 80) closers[last] = (closers[last] ?? 0) + 1
    if (/[ěščřžýáíéůú]/i.test(s)) czech++
  }
  const sentences = clean.flatMap((s) => s.replace(/#[\p{L}\d_]+/gu, '').split(/[.!?]+/).map((x) => x.trim()).filter(Boolean))
  const top = (o: Record<string, number>, k: number) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, k).map(([x]) => x)
  return {
    samples: clean,
    avgLength: Math.round(avg(clean.map((s) => s.length))),
    avgSentenceLength: round(avg(sentences.map((s) => s.split(/\s+/).length)), 1),
    emojiPerCaption: round(avg(clean.map((s) => (s.match(EMOJI_RE) ?? []).length)), 1),
    topEmojis: top(emojis, 6),
    exclamationRate: round(avg(clean.map((s) => (s.match(/!/g) ?? []).length)), 1),
    questionRate: round(avg(clean.map((s) => (s.match(/\?/g) ?? []).length)), 1),
    usesLineBreaks: avg(clean.map((s) => (s.includes('\n') ? 1 : 0))) >= 0.5,
    avgHashtags: round(avg(clean.map((s) => (s.match(/#[\p{L}\d_]+/gu) ?? []).length)), 1),
    commonOpeners: top(openers, 3),
    commonClosers: top(closers, 3),
    language: czech === 0 ? 'en' : czech === clean.length ? 'cs' : 'mixed',
    analyzedAt: nowIso(),
  }
}
