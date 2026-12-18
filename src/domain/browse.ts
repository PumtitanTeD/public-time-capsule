import { computeStatus } from './clock'
import type { CapsuleSummary, Category, Mood } from './types'

export type FeedSort = 'soonest' | 'newest' | 'oldest' | 'longest-wait'
export type FeedStatusFilter = 'all' | 'locked' | 'open' | 'expired'

export interface FeedFilters {
  query: string
  category: Category | 'all'
  mood: Mood | 'all'
  tag: string | 'all'
  status: FeedStatusFilter
  sort: FeedSort
}

export const DEFAULT_FILTERS: FeedFilters = {
  query: '',
  category: 'all',
  mood: 'all',
  tag: 'all',
  status: 'all',
  sort: 'soonest',
}

/**
 * Filtering only ever sees CapsuleSummary objects (no pages/blocks), which is
 * what keeps locked payload text out of search results by construction.
 */
export function filterCapsules(
  capsules: CapsuleSummary[],
  filters: FeedFilters,
  now: number,
): CapsuleSummary[] {
  const query = filters.query.trim().toLowerCase()
  const filtered = capsules.filter((capsule) => {
    if (filters.category !== 'all' && capsule.category !== filters.category) return false
    if (filters.mood !== 'all' && capsule.mood !== filters.mood) return false
    if (filters.tag !== 'all' && !capsule.tags.includes(filters.tag)) return false
    if (filters.status !== 'all' && computeStatus(capsule, now) !== filters.status) return false
    if (!query) return true
    const haystack = [capsule.title, capsule.teaser, capsule.tags.join(' ')].join(' ').toLowerCase()
    return haystack.includes(query)
  })
  return sortCapsules(filtered, filters.sort, now)
}

export function sortCapsules(
  capsules: CapsuleSummary[],
  sort: FeedSort,
  now: number,
): CapsuleSummary[] {
  const copy = [...capsules]
  switch (sort) {
    case 'newest':
      return copy.sort((a, b) => b.createdAt - a.createdAt)
    case 'oldest':
      return copy.sort((a, b) => a.createdAt - b.createdAt)
    case 'longest-wait':
      return copy.sort((a, b) => a.unlockAt - b.unlockAt)
    case 'soonest':
    default:
      return copy.sort((a, b) => {
        const aStatus = computeStatus(a, now)
        const bStatus = computeStatus(b, now)
        const rank = (status: string) => (status === 'locked' ? 0 : status === 'open' ? 1 : 2)
        if (rank(aStatus) !== rank(bStatus)) return rank(aStatus) - rank(bStatus)
        return Math.abs(a.unlockAt - now) - Math.abs(b.unlockAt - now)
      })
  }
}

export function collectTags(capsules: CapsuleSummary[]): string[] {
  const set = new Set<string>()
  for (const capsule of capsules) for (const tag of capsule.tags) set.add(tag)
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'))
}

export function groupByYear(capsules: CapsuleSummary[]): { year: number; capsules: CapsuleSummary[] }[] {
  const map = new Map<number, CapsuleSummary[]>()
  for (const capsule of capsules) {
    const year = new Date(capsule.unlockAt).getFullYear()
    const bucket = map.get(year) ?? []
    bucket.push(capsule)
    map.set(year, bucket)
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, list]) => ({
      year,
      capsules: list.sort((a, b) => a.unlockAt - b.unlockAt),
    }))
}
