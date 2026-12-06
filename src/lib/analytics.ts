/**
 * Analytics computed only from records the user entered.
 * Every conclusion carries its sample size; nothing is extrapolated.
 */
import type { GrowthSnapshot, PerformanceRecord } from '@/data/schema'
import { format, parseISO, startOfMonth } from 'date-fns'
import { avg, formatNumber, groupBy, labelize, pct, sum } from './utils'
import { fmtDate } from './dates'
import { t, tn } from '@/i18n'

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
      const tt = totals(g[k])
      return { month: k, label: fmtDate(k + '-01', "MMM ''yy"), ...tt, engagementPct: +(tt.engagement * 100).toFixed(2) }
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

export function bestBy<T>(items: T[], score: (tt: T) => number): T | undefined {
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
    missing.push(t('Add at least 3 published videos to see patterns (you have {n}).', { n }))
    return { insights, missing }
  }
  const overallViews = avg(records.map((r) => r.views))

  const cats = breakdown(records, (r) => r.category).filter((c) => c.n >= 2)
  if (cats.length >= 2) {
    const top = cats[0]
    const lift = top.avgViews / overallViews - 1
    insights.push({ id: 'cat', text: t('{category} videos average {views} views — {lift} above your overall average.', { category: labelize(top.key), views: formatNumber(Math.round(top.avgViews)), lift: pct(lift, 0) }), basis: t('{count} “{category}” videos vs. {total} total', { count: top.n, category: labelize(top.key), total: n }), confidence: conf(top.n) })
  } else missing.push(t('Tag at least 2 videos in each of 2+ categories to compare categories.'))

  const lens = breakdown(records, (r) => (r.videoLengthSec ? lengthBucket(r.videoLengthSec) : undefined)).filter((c) => c.n >= 2)
  if (lens.length >= 2) {
    const bestW = bestBy(lens, (l) => l.engagement)!
    insights.push({ id: 'len', text: t('Videos of {length} have your highest average engagement ({rate}).', { length: bestW.key, rate: pct(bestW.engagement) }), basis: tn(bestW.n, '{n} video in that length range', '{n} videos in that length range'), confidence: conf(bestW.n) })
  } else missing.push(t('Record video length for more videos to compare lengths.'))

  const hooks = breakdown(records, (r) => r.hookType).filter((c) => c.n >= 2)
  if (hooks.length >= 2) {
    const h = hooks[0]
    insights.push({ id: 'hook', text: t('“{hook}” hooks lead your views (avg {views}).', { hook: labelize(h.key), views: formatNumber(Math.round(h.avgViews)) }), basis: tn(h.n, '{n} video with this hook type', '{n} videos with this hook type'), confidence: conf(h.n) })
  } else missing.push(t('Set a hook type on at least 2 videos per type to compare hooks.'))

  const saveRate = (r: PerformanceRecord) => (r.views ? r.saves / r.views : 0)
  const topSave = bestBy(records, saveRate)
  if (topSave && saveRate(topSave) > 0) {
    insights.push({ id: 'save', text: t('“{title}” has your best save rate ({rate} of views) — a strong signal for a follow-up or a series.', { title: topSave.title, rate: pct(saveRate(topSave)) }), basis: t('single video comparison'), confidence: 'low' })
  }

  const weekdays = breakdown(records, (r) => fmtDate(r.publishedAt, 'EEEE')).filter((c) => c.n >= 2)
  if (weekdays.length >= 2) {
    insights.push({ id: 'day', text: t('Posts published on {weekday} average the most views.', { weekday: weekdays[0].key }), basis: tn(weekdays[0].n, '{n} post on that weekday', '{n} posts on that weekday'), confidence: conf(weekdays[0].n) })
  }

  if (growth.length >= 2) {
    const g = growth.slice().sort((a, b) => a.date.localeCompare(b.date))
    const first = g[0]
    const last = g[g.length - 1]
    const days = Math.max(1, (parseISO(last.date).getTime() - parseISO(first.date).getTime()) / 864e5)
    const perWeek = ((last.followers - first.followers) / days) * 7
    insights.push({ id: 'growth', text: t('Follower growth: {change} per week since {date}.', { change: (perWeek >= 0 ? '+' : '') + Math.round(perWeek), date: fmtDate(first.date, 'd MMM') }), basis: tn(g.length, '{n} follower snapshot', '{n} follower snapshots'), confidence: g.length >= 6 ? 'medium' : 'low' })
  } else missing.push(t('Log follower counts on at least 2 dates to track growth.'))
  return { insights, missing }
}

