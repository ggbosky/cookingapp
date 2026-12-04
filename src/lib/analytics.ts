/**
 * Analytics computed only from records the user entered.
 * Every conclusion carries its sample size; nothing is extrapolated.
 */
import type { GrowthSnapshot, PerformanceRecord } from '@/data/schema'
import { format, parseISO, startOfMonth } from 'date-fns'
import { avg, groupBy, sum } from './utils'

export function engagementRate(r: Pick<PerformanceRecord, 'likes' | 'comments' | 'saves' | 'shares' | 'reach' | 'views'>) {
  const denom = r.reach || r.views
  if (!denom) return 0
  return (r.likes + r.comments + r.saves + r.shares) / denom
}

export function totals(records: PerformanceRecord[]) {
  return {
    count: records.length,
    views: sum(records.map((r) => r.views)),
    reach: sum(records.map((r) => r.reach)),
    likes: sum(records.map((r) => r.likes)),
    comments: sum(records.map((r) => r.comments)),
    saves: sum(records.map((r) => r.saves)),
    shares: sum(records.map((r) => r.shares)),
    followers: sum(records.map((r) => r.followersGained)),
    engagement: avg(records.map(engagementRate)),
    watch: avg(records.map((r) => r.avgWatchTimeSec)),
  }
}

export function byMonth(records: PerformanceRecord[]) {
  const g = groupBy(records, (r) => format(startOfMonth(parseISO(r.publishedAt)), 'yyyy-MM'))
  return Object.keys(g)
    .sort()
    .map((k) => {
      const t = totals(g[k])
      return { month: k, label: format(parseISO(k + '-01'), "MMM ''yy"), ...t, engagementPct: +(t.engagement * 100).toFixed(2) }
    })
}

export function lengthBucket(sec: number) {
  if (sec <= 15) return '≤15 s'
  if (sec <= 30) return '16–30 s'
  if (sec <= 45) return '31–45 s'
  if (sec <= 60) return '46–60 s'
  return '60 s+'
}

export function breakdown(records: PerformanceRecord[], key: (r: PerformanceRecord) => string | undefined) {
  const valid = records.filter((r) => key(r))
  const g = groupBy(valid, (r) => key(r)!)
  return Object.entries(g)
    .map(([k, rs]) => ({ key: k, n: rs.length, avgViews: avg(rs.map((r) => r.views)), avgSaves: avg(rs.map((r) => r.saves)), avgShares: avg(rs.map((r) => r.shares)), engagement: avg(rs.map(engagementRate)) }))
    .sort((a, b) => b.avgViews - a.avgViews)
}

export function bestBy<T>(items: T[], score: (t: T) => number): T | undefined {
  let best: T | undefined
  let s = -Infinity
  for (const it of items) {
    const v = score(it)
    if (v > s) {
      s = v
      best = it
    }
  }
  return best
}

export interface Insight {
  id: string
  text: string
  basis: string
  confidence: 'low' | 'medium' | 'high'
}

/** Rule-based observations. Requires minimum sample sizes; otherwise explains what is missing. */
export function computeInsights(records: PerformanceRecord[], growth: GrowthSnapshot[]): { insights: Insight[]; missing: string[] } {
  const insights: Insight[] = []
  const missing: string[] = []
  const n = records.length
  const conf = (k: number): Insight['confidence'] => (k >= 12 ? 'high' : k >= 6 ? 'medium' : 'low')
  if (n < 3) {
    missing.push(`Add at least 3 published videos to see patterns (you have ${n}).`)
    return { insights, missing }
  }
  const overallViews = avg(records.map((r) => r.views))

  const cats = breakdown(records, (r) => r.category).filter((c) => c.n >= 2)
  if (cats.length >= 2) {
    const top = cats[0]
    const lift = top.avgViews / overallViews - 1
    insights.push({ id: 'cat', text: `${cap(top.key)} videos average ${Math.round(top.avgViews).toLocaleString()} views — ${Math.round(lift * 100)}% above your overall average.`, basis: `${top.n} ${top.key} videos vs. ${n} total`, confidence: conf(top.n) })
  } else missing.push('Tag at least 2 videos in each of 2+ categories to compare categories.')

  const lens = breakdown(records, (r) => (r.videoLengthSec ? lengthBucket(r.videoLengthSec) : undefined)).filter((c) => c.n >= 2)
  if (lens.length >= 2) {
    const bestW = bestBy(lens, (l) => l.engagement)!
    insights.push({ id: 'len', text: `Videos of ${bestW.key} have your highest average engagement (${(bestW.engagement * 100).toFixed(1)}%).`, basis: `${bestW.n} videos in that length range`, confidence: conf(bestW.n) })
  } else missing.push('Record video length for more videos to compare lengths.')

  const hooks = breakdown(records, (r) => r.hookType).filter((c) => c.n >= 2)
  if (hooks.length >= 2) {
    const h = hooks[0]
    insights.push({ id: 'hook', text: `“${cap(h.key)}” hooks lead your views (avg ${Math.round(h.avgViews).toLocaleString()}).`, basis: `${h.n} videos with this hook type`, confidence: conf(h.n) })
  } else missing.push('Set a hook type on at least 2 videos per type to compare hooks.')

  const saveRate = (r: PerformanceRecord) => (r.views ? r.saves / r.views : 0)
  const topSave = bestBy(records, saveRate)
  if (topSave && saveRate(topSave) > 0) {
    insights.push({ id: 'save', text: `“${topSave.title}” has your best save rate (${(saveRate(topSave) * 100).toFixed(1)}% of views) — a strong signal for a follow-up or a series.`, basis: 'single video comparison', confidence: 'low' })
  }

  const weekdays = breakdown(records, (r) => format(parseISO(r.publishedAt), 'EEEE')).filter((c) => c.n >= 2)
  if (weekdays.length >= 2) {
    insights.push({ id: 'day', text: `Posts published on ${weekdays[0].key} average the most views.`, basis: `${weekdays[0].n} posts on that weekday`, confidence: conf(weekdays[0].n) })
  }

  if (growth.length >= 2) {
    const g = growth.slice().sort((a, b) => a.date.localeCompare(b.date))
    const first = g[0]
    const last = g[g.length - 1]
    const days = Math.max(1, (parseISO(last.date).getTime() - parseISO(first.date).getTime()) / 864e5)
    const perWeek = ((last.followers - first.followers) / days) * 7
    insights.push({ id: 'growth', text: `Follower growth: ${perWeek >= 0 ? '+' : ''}${Math.round(perWeek)} per week since ${format(parseISO(first.date), 'd MMM')}.`, basis: `${g.length} follower snapshots`, confidence: g.length >= 6 ? 'medium' : 'low' })
  } else missing.push('Log follower counts on at least 2 dates to track growth.')
  return { insights, missing }
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
