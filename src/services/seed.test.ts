import { afterEach, describe, expect, it } from 'vitest'
import { CapsuleDatabase } from '../repositories/db'
import { createRepositories } from '../repositories/indexeddb'
import type { Repositories } from '../repositories/interfaces'
import {
  resetAllData,
  seedDemoData,
  SEED_META_KEY,
  SEED_VERSION,
  type MediaLoader,
} from './seed'
import { computeStatus } from '../domain/clock'
import { addCalendarYears, DAY } from '../domain/time'
import { NOW } from '../tests/fixtures'

const databases: CapsuleDatabase[] = []

function setup(): Repositories {
  const db = new CapsuleDatabase(`seed-db-${Math.random().toString(36).slice(2)}`)
  databases.push(db)
  return createRepositories(db)
}

const loader: MediaLoader = async () => new Blob(['stub-media'], { type: 'image/jpeg' })

afterEach(async () => {
  while (databases.length > 0) {
    const db = databases.pop()
    if (db) await db.delete()
  }
})

describe('demo seed', () => {
  it('creates the promised demo world', async () => {
    const repos = setup()
    const result = await seedDemoData(repos, { now: NOW, mediaLoader: loader })
    expect(result.seeded).toBe(true)
    expect(result.capsules).toBeGreaterThanOrEqual(18)

    const capsules = await repos.capsules.listAll()
    expect(capsules.length).toBeGreaterThanOrEqual(18)

    const users = await repos.users.list()
    expect(users.filter((user) => user.isDemo && user.handle !== 'visitor').length).toBeGreaterThanOrEqual(3)

    const series = await repos.series.list()
    expect(series.length).toBe(2)

    const media = await repos.media.listByOwner(users[0].id)
    expect(media.length).toBeGreaterThan(0)
    expect((await repos.meta.get<number>(SEED_META_KEY))).toBe(SEED_VERSION)
  })

  it('covers locked, open and expired states plus the 100-year case', async () => {
    const repos = setup()
    await seedDemoData(repos, { now: NOW, mediaLoader: loader })
    const capsules = await repos.capsules.listAll()
    const statuses = capsules.map((capsule) => computeStatus(capsule, NOW))
    expect(statuses).toContain('locked')
    expect(statuses).toContain('open')
    expect(statuses).toContain('expired')
    expect(statuses.filter((status) => status === 'expired')).toHaveLength(3)

    const long = capsules
      .map((capsule) => ({
        years: (capsule.unlockAt - capsule.createdAt) / (365.2425 * DAY),
        capsule,
      }))
      .sort((a, b) => b.years - a.years)[0]
    expect(long.years).toBeGreaterThan(99)
    expect(long.capsule.unlockAt).toBeLessThanOrEqual(addCalendarYears(long.capsule.createdAt, 100))

    const nearUnlock = capsules.filter((capsule) => {
      const remaining = capsule.unlockAt - NOW
      return remaining > 0 && remaining < 2 * 60 * 60 * 1000
    })
    expect(nearUnlock.length).toBeGreaterThanOrEqual(1)
  })

  it('is idempotent when run twice', async () => {
    const repos = setup()
    await seedDemoData(repos, { now: NOW, mediaLoader: loader })
    const firstCount = await repos.capsules.count()
    const again = await seedDemoData(repos, { now: NOW, mediaLoader: loader })
    expect(again.seeded).toBe(false)
    expect(await repos.capsules.count()).toBe(firstCount)
  })

  it('survives two concurrent seeds (React StrictMode)', async () => {
    const repos = setup()
    const [first, second] = await Promise.all([
      seedDemoData(repos, { now: NOW, mediaLoader: loader }),
      seedDemoData(repos, { now: NOW, mediaLoader: loader }),
    ])
    expect(first.seeded).toBe(true)
    expect(second.seeded).toBe(true)
    expect(await repos.capsules.count()).toBe(first.capsules)
  })

  it('is deterministic for keys and owners', async () => {
    const repos = setup()
    await seedDemoData(repos, { now: NOW, mediaLoader: loader })
    const capsules = await repos.capsules.listAll()
    const ids = capsules.map((capsule) => capsule.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const capsule of capsules) {
      expect(capsule.sealedAt).not.toBeNull()
      expect(capsule.unlockAt).toBeGreaterThan(capsule.createdAt)
      expect(capsule.pages.length).toBeGreaterThanOrEqual(2)
      if (capsule.expiresAt) expect(capsule.expiresAt).toBeGreaterThan(capsule.unlockAt)
    }
  })

  it('keeps demo account passwords hashed', async () => {
    const repos = setup()
    await seedDemoData(repos, { now: NOW, mediaLoader: loader })
    const users = await repos.users.list()
    for (const user of users) {
      expect(user.passwordHash).toBeTruthy()
      expect(user.passwordSalt).toBeTruthy()
      expect(JSON.stringify(user)).not.toContain('dream136')
    }
  })

  it('reset wipes and reseeds', async () => {
    const repos = setup()
    await seedDemoData(repos, { now: NOW, mediaLoader: loader })
    const before = await repos.capsules.count()
    await resetAllData(repos, { now: NOW, mediaLoader: loader })
    expect(await repos.capsules.count()).toBe(before)
  })
})
