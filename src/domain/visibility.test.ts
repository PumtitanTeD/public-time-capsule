import { describe, expect, it } from 'vitest'
import {
  canEditCapsule,
  canFollow,
  canViewCapsule,
  isDiscoverable,
  profileVisibleCapsules,
  resolveCapsuleAccess,
} from '../domain/visibility'
import { summarize } from '../domain/labels'
import { DAY } from '../domain/time'
import { makeCapsule, makeUser, NOW } from '../tests/fixtures'

describe('visibility rules', () => {
  it('allows guests to view public and unlisted only', () => {
    expect(canViewCapsule({ ownerId: 'u1', visibility: 'public' }, null)).toBe(true)
    expect(canViewCapsule({ ownerId: 'u1', visibility: 'unlisted' }, null)).toBe(true)
    expect(canViewCapsule({ ownerId: 'u1', visibility: 'private' }, null)).toBe(false)
  })

  it('lets the owner view their own private capsule', () => {
    expect(canViewCapsule({ ownerId: 'u1', visibility: 'private' }, 'u1')).toBe(true)
    expect(canViewCapsule({ ownerId: 'u1', visibility: 'private' }, 'u2')).toBe(false)
  })

  it('puts only public capsules into discovery, including expired archive entries', () => {
    const publicCapsule = makeCapsule({ visibility: 'public' })
    const unlisted = makeCapsule({ visibility: 'unlisted' })
    const privateCapsule = makeCapsule({ visibility: 'private' })
    const expired = makeCapsule({
      visibility: 'public',
      createdAt: NOW - 40 * DAY,
      sealedAt: NOW - 40 * DAY,
      unlockAt: NOW - 30 * DAY,
      expiresAt: NOW - 1,
    })
    expect(isDiscoverable(publicCapsule, null, NOW)).toBe(true)
    expect(isDiscoverable(unlisted, null, NOW)).toBe(false)
    expect(isDiscoverable(privateCapsule, null, NOW)).toBe(false)
    expect(isDiscoverable(expired, null, NOW)).toBe(true)
  })

  it('never lists a private capsule on a public profile', () => {
    const privateCapsule = makeCapsule({ visibility: 'private', ownerId: 'u1' })
    const summaries = profileVisibleCapsules([privateCapsule], 'u1', null, NOW)
    expect(summaries).toHaveLength(0)
  })

  it('shows private capsules to the owner profile view', () => {
    const privateCapsule = makeCapsule({ visibility: 'private', ownerId: 'u1' })
    const summaries = profileVisibleCapsules([privateCapsule], 'u1', 'u1', NOW)
    expect(summaries).toHaveLength(1)
  })
})

describe('capsule access projection', () => {
  const locked = makeCapsule({ unlockAt: NOW + DAY })
  const open = makeCapsule({ unlockAt: NOW - DAY, createdAt: NOW - 5 * DAY, sealedAt: NOW - 5 * DAY })
  const expired = makeCapsule({
    createdAt: NOW - 40 * DAY,
    sealedAt: NOW - 40 * DAY,
    unlockAt: NOW - 30 * DAY,
    expiresAt: NOW - DAY,
  })

  it('returns a summary without pages for a locked capsule', () => {
    const access = resolveCapsuleAccess(locked, null, NOW)
    expect(access.kind).toBe('locked')
    if (access.kind !== 'locked') throw new Error('expected locked')
    expect(access.capsule.title).toBe(locked.title)
    expect('pages' in access.capsule).toBe(false)
    // A block's secret text must not survive anywhere in the projection.
    expect(JSON.stringify(access)).not.toContain('ข้อความลับ')
  })

  it('returns the full capsule only when open', () => {
    const access = resolveCapsuleAccess(open, null, NOW)
    expect(access.kind).toBe('open')
    if (access.kind !== 'open') throw new Error('expected open')
    expect(access.capsule.pages[0].blocks[0]).toMatchObject({ type: 'text' })
  })

  it('returns no metadata at all for a forbidden private capsule', () => {
    const privateCapsule = makeCapsule({ visibility: 'private' })
    const access = resolveCapsuleAccess(privateCapsule, 'someone_else', NOW)
    expect(access).toEqual({ kind: 'forbidden' })
    expect(JSON.stringify(access)).not.toContain(privateCapsule.title)
  })

  it('treats expired capsules as unreadable even for the owner', () => {
    const access = resolveCapsuleAccess(expired, expired.ownerId, NOW)
    expect(access.kind).toBe('expired')
    if (access.kind !== 'expired') throw new Error('expected expired')
    expect(JSON.stringify(access)).not.toContain('ข้อความลับ')
  })

  it('returns not_found for a missing capsule', () => {
    expect(resolveCapsuleAccess(undefined, null, NOW)).toEqual({ kind: 'not_found' })
  })
})

describe('ownership and social guards', () => {
  it('blocks following yourself', () => {
    const me = makeUser({ id: 'u1' })
    expect(canFollow(me, 'u1')).toBe(false)
    expect(canFollow(me, 'u2')).toBe(true)
    expect(canFollow(me, null)).toBe(false)
  })

  it('allows editing only unsealed capsules', () => {
    expect(canEditCapsule({ sealedAt: null }, 'u1')).toBe(true)
    expect(canEditCapsule({ sealedAt: NOW }, 'u1')).toBe(false)
    expect(canEditCapsule({ sealedAt: null }, null)).toBe(false)
  })

  it('summaries expose counts but never block text', () => {
    const summary = summarize(makeCapsule())
    expect(summary.pageCount).toBe(1)
    expect(summary.blockCount).toBe(1)
    expect(JSON.stringify(summary)).not.toContain('ข้อความลับ')
  })
})
