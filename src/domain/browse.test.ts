import { describe, expect, it } from 'vitest'
import { collectTags, DEFAULT_FILTERS, filterCapsules, groupByYear, sortCapsules } from '../domain/browse'
import { summarize } from '../domain/labels'
import { DAY } from '../domain/time'
import { makeCapsule, NOW } from '../tests/fixtures'

const lockedMemory = summarize(
  makeCapsule({
    id: 'a',
    title: 'ความทรงจำเรื่องฝน',
    teaser: 'คำโปรยเกี่ยวกับฝนตกในเดือนกันยายน',
    unlockAt: NOW + 3 * DAY,
    createdAt: NOW - DAY,
    sealedAt: NOW - DAY,
  }),
)

const openLetter = summarize(
  makeCapsule({
    id: 'b',
    title: 'จดหมายถึงเพื่อนเก่า',
    teaser: 'เรื่องราวของเพื่อนที่ไม่ได้เจอกันนาน',
    category: 'letter',
    mood: 'hopeful',
    tags: ['มิตรภาพ'],
    unlockAt: NOW - 2 * DAY,
    createdAt: NOW - 10 * DAY,
    sealedAt: NOW - 10 * DAY,
  }),
)

const expired = summarize(
  makeCapsule({
    id: 'c',
    title: 'แคปซูลที่หมดเวลา',
    teaser: 'เรื่องราวที่ปิดหน้าต่างไปแล้ว',
    unlockAt: NOW - 40 * DAY,
    createdAt: NOW - 50 * DAY,
    sealedAt: NOW - 50 * DAY,
    expiresAt: NOW - 5 * DAY,
  }),
)

const all = [lockedMemory, openLetter, expired]

describe('feed filtering and search', () => {
  it('filters by status from the clock, not stored flags', () => {
    const locked = filterCapsules(all, { ...DEFAULT_FILTERS, status: 'locked' }, NOW)
    const open = filterCapsules(all, { ...DEFAULT_FILTERS, status: 'open' }, NOW)
    const gone = filterCapsules(all, { ...DEFAULT_FILTERS, status: 'expired' }, NOW)
    expect(locked.map((capsule) => capsule.id)).toEqual(['a'])
    expect(open.map((capsule) => capsule.id)).toEqual(['b'])
    expect(gone.map((capsule) => capsule.id)).toEqual(['c'])
  })

  it('searches title, teaser and tags only', () => {
    expect(filterCapsules(all, { ...DEFAULT_FILTERS, query: 'ฝน' }, NOW).map((c) => c.id)).toEqual(['a'])
    expect(filterCapsules(all, { ...DEFAULT_FILTERS, query: 'มิตรภาพ' }, NOW).map((c) => c.id)).toEqual([
      'b',
    ])
  })

  it('cannot match locked block text because summaries have no blocks', () => {
    const results = filterCapsules(all, { ...DEFAULT_FILTERS, query: 'ข้อความลับ' }, NOW)
    expect(results).toHaveLength(0)
    const serialized = JSON.stringify(all)
    expect(serialized).not.toContain('ข้อความลับ')
  })

  it('filters by category and mood', () => {
    expect(
      filterCapsules(all, { ...DEFAULT_FILTERS, category: 'letter' }, NOW).map((c) => c.id),
    ).toEqual(['b'])
    expect(filterCapsules(all, { ...DEFAULT_FILTERS, mood: 'hopeful' }, NOW).map((c) => c.id)).toEqual([
      'b',
    ])
  })

  it('filters by tag', () => {
    expect(filterCapsules(all, { ...DEFAULT_FILTERS, tag: 'มิตรภาพ' }, NOW).map((c) => c.id)).toEqual([
      'b',
    ])
    expect(filterCapsules(all, { ...DEFAULT_FILTERS, tag: 'ไม่มีอยู่' }, NOW)).toHaveLength(0)
  })
})

describe('sorting and grouping', () => {
  it('sorts locked capsules by soonest unlock first', () => {
    const sorted = sortCapsules(
      [
        summarize(makeCapsule({ id: 'far', unlockAt: NOW + 90 * DAY })),
        summarize(makeCapsule({ id: 'near', unlockAt: NOW + 2 * DAY })),
      ],
      'soonest',
      NOW,
    )
    expect(sorted[0].id).toBe('near')
  })

  it('sorts by creation date', () => {
    expect(sortCapsules(all, 'newest', NOW)[0].id).toBe('a')
    expect(sortCapsules(all, 'oldest', NOW)[0].id).toBe('c')
  })

  it('groups capsules by unlock year in ascending order', () => {
    const groups = groupByYear([
      summarize(makeCapsule({ id: 'x', unlockAt: new Date(2030, 0, 1).getTime() })),
      summarize(makeCapsule({ id: 'y', unlockAt: new Date(2027, 0, 1).getTime() })),
      summarize(makeCapsule({ id: 'z', unlockAt: new Date(2027, 6, 1).getTime() })),
    ])
    expect(groups.map((group) => group.year)).toEqual([2027, 2030])
    expect(groups[0].capsules).toHaveLength(2)
  })

  it('collects unique sorted tags', () => {
    expect(collectTags(all)).toEqual(['ความทรงจำ', 'ทดสอบ', 'มิตรภาพ'])
  })
})
