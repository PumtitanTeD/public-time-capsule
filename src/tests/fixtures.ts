import type { Capsule, User } from '../domain/types'
import { addCalendarYears, DAY } from '../domain/time'

export const NOW = Date.UTC(2026, 4, 17, 3, 0, 0) // fixed "now" for deterministic tests

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user_test',
    handle: 'tester',
    displayName: 'ผู้ทดสอบ',
    bio: 'ทดสอบ',
    avatarSeed: 'tester',
    coverTone: 'midnight-violet',
    createdAt: NOW - 30 * DAY,
    isDemo: false,
    ...overrides,
  }
}

export function makeCapsule(overrides: Partial<Capsule> = {}): Capsule {
  const base: Capsule = {
    id: 'cap_test',
    ownerId: 'user_test',
    title: 'แคปซูลทดสอบ',
    teaser: 'คำโปรยสำหรับทดสอบ',
    category: 'memory',
    mood: 'nostalgic',
    tags: ['ทดสอบ', 'ความทรงจำ'],
    vessel: 'celestial',
    theme: 'midnight-violet',
    visibility: 'public',
    createdAt: NOW - 10 * DAY,
    unlockAt: NOW + 10 * DAY,
    sealedAt: NOW - 10 * DAY,
    pages: [
      {
        id: 'page_1',
        title: 'หน้าแรก',
        blocks: [
          {
            id: 'block_1',
            type: 'text',
            text: 'ข้อความลับที่ยังไม่ควรปรากฏก่อนถึงเวลา',
            style: 'serif',
          },
        ],
      },
    ],
    schemaVersion: 1,
  }
  return { ...base, ...overrides }
}

export function hundredYearCapsule(): Capsule {
  return makeCapsule({
    createdAt: NOW,
    sealedAt: NOW,
    unlockAt: addCalendarYears(NOW, 100),
  })
}
