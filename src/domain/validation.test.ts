import { describe, expect, it } from 'vitest'
import {
  createCapsuleDraftSchema,
  MAX_BLOCKS_TOTAL,
  MAX_PAGES,
  MAX_TAGS,
  validateCapsuleDraft,
  validateSealTimeRange,
  validateUnlockWindow,
} from '../domain/validation'
import { addCalendarYears, DAY, MINUTE } from '../domain/time'
import { NOW } from '../tests/fixtures'

function draft(overrides: Record<string, unknown> = {}) {
  return {
    title: 'ชื่อแคปซูลทดสอบ',
    teaser: 'คำโปรยที่ยาวพอสำหรับการทดสอบครั้งนี้',
    category: 'memory',
    mood: 'nostalgic',
    tags: ['ทดสอบ', 'ฤดูกาล'],
    vessel: 'celestial',
    theme: 'midnight-violet',
    visibility: 'public',
    unlockAt: NOW + 7 * DAY,
    pages: [
      {
        id: 'p1',
        title: 'หน้าแรก',
        blocks: [{ id: 'b1', type: 'text', text: 'เนื้อหาทดสอบ', style: 'serif' }],
      },
    ],
    ...overrides,
  }
}

describe('capsule draft validation', () => {
  it('accepts a complete draft', () => {
    const result = validateCapsuleDraft(draft(), NOW)
    expect(result.ok).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('rejects short titles and teasers with Thai messages', () => {
    const result = validateCapsuleDraft(draft({ title: 'ก', teaser: 'สั้น' }), NOW)
    expect(result.ok).toBe(false)
    expect(result.errors.some((error) => error.path === 'title')).toBe(true)
    expect(result.errors.some((error) => error.path === 'teaser')).toBe(true)
  })

  it('requires at least one block', () => {
    const result = validateCapsuleDraft(
      draft({ pages: [{ id: 'p1', title: '', blocks: [] }] }),
      NOW,
    )
    expect(result.ok).toBe(false)
    expect(result.errors.some((error) => error.message.includes('อย่างน้อย 1 บล็อก'))).toBe(true)
  })

  it('rejects an expiry at or before the unlock moment', () => {
    const result = validateCapsuleDraft(
      draft({ unlockAt: NOW + 5 * DAY, expiresAt: NOW + 5 * DAY }),
      NOW,
    )
    expect(result.ok).toBe(false)
    expect(result.errors.some((error) => error.path === 'expiresAt')).toBe(true)
  })

  it('rejects unlock windows beyond 100 calendar years', () => {
    const result = validateCapsuleDraft(
      draft({ unlockAt: addCalendarYears(NOW, 100) + DAY }),
      NOW,
    )
    expect(result.ok).toBe(false)
    expect(result.errors.some((error) => error.message.includes('100 ปี'))).toBe(true)
  })

  it('accepts exactly the 100-year boundary', () => {
    const result = validateCapsuleDraft(draft({ unlockAt: addCalendarYears(NOW, 100) }), NOW)
    expect(result.ok).toBe(true)
  })

  it('rejects duplicate and excessive tags', () => {
    const duplicate = validateCapsuleDraft(draft({ tags: ['ซ้ำ', 'ซ้ำ'] }), NOW)
    expect(duplicate.ok).toBe(false)
    const tooMany = validateCapsuleDraft(
      draft({ tags: Array.from({ length: MAX_TAGS + 1 }, (_, index) => `แท็ก${index}`) }),
      NOW,
    )
    expect(tooMany.ok).toBe(false)
  })

  it('enforces page and block ceilings', () => {
    const manyPages = Array.from({ length: MAX_PAGES + 1 }, (_, index) => ({
      id: `p${index}`,
      title: '',
      blocks: [{ id: `b${index}`, type: 'text' as const, text: 'x', style: 'sans' as const }],
    }))
    expect(validateCapsuleDraft(draft({ pages: manyPages }), NOW).ok).toBe(false)

    const manyBlocks = [
      {
        id: 'p1',
        title: '',
        blocks: Array.from({ length: MAX_BLOCKS_TOTAL + 1 }, (_, index) => ({
          id: `b${index}`,
          type: 'text' as const,
          text: 'x',
          style: 'sans' as const,
        })),
      },
    ]
    expect(validateCapsuleDraft(draft({ pages: manyBlocks }), NOW).ok).toBe(false)
  })

  it('rejects unknown enum values', () => {
    expect(validateCapsuleDraft(draft({ visibility: 'secret' }), NOW).ok).toBe(false)
    expect(validateCapsuleDraft(draft({ category: 'unknown' }), NOW).ok).toBe(false)
  })

  it('keeps the zod schema reusable with an injected now', () => {
    const schema = createCapsuleDraftSchema(NOW)
    expect(schema.safeParse(draft()).success).toBe(true)
  })
})

describe('time window helpers', () => {
  it('rejects unlock times in the past when creating', () => {
    const errors = validateUnlockWindow(NOW, NOW - 2 * MINUTE, NOW)
    expect(errors.some((error) => error.path === 'unlockAt')).toBe(true)
  })

  it('rejects unlock windows over 100 years from creation', () => {
    const errors = validateUnlockWindow(NOW, addCalendarYears(NOW, 101), NOW)
    expect(errors.some((error) => error.message.includes('100 ปี'))).toBe(true)
  })

  it('rejects a seal where unlock is before creation', () => {
    const errors = validateSealTimeRange(NOW, NOW - DAY)
    expect(errors).toHaveLength(1)
  })
})
