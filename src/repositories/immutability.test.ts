import { afterEach, describe, expect, it } from 'vitest'
import { CapsuleDatabase } from '../repositories/db'
import { createRepositories } from '../repositories/indexeddb'
import { ImmutableCapsuleError } from '../repositories/interfaces'
import type { Repositories } from '../repositories/interfaces'
import { makeCapsule, NOW } from '../tests/fixtures'

const databases: CapsuleDatabase[] = []

function setup(): { db: CapsuleDatabase; repos: Repositories } {
  const db = new CapsuleDatabase(`test-db-${Math.random().toString(36).slice(2)}`)
  databases.push(db)
  return { db, repos: createRepositories(db) }
}

afterEach(async () => {
  while (databases.length > 0) {
    const db = databases.pop()
    if (db) await db.delete()
  }
})

describe('sealed capsule immutability at the storage layer', () => {
  it('stores and reads a capsule', async () => {
    const { repos } = setup()
    const capsule = makeCapsule()
    await repos.capsules.put(capsule)
    expect((await repos.capsules.get(capsule.id))?.title).toBe(capsule.title)
    expect(await repos.capsules.count()).toBe(1)
  })

  it('allows re-writing an identical sealed capsule', async () => {
    const { repos } = setup()
    const capsule = makeCapsule()
    await repos.capsules.put(capsule)
    await expect(repos.capsules.put(capsule)).resolves.toBeUndefined()
  })

  it('rejects edits to a sealed capsule', async () => {
    const { repos } = setup()
    const capsule = makeCapsule()
    await repos.capsules.put(capsule)
    await expect(repos.capsules.put({ ...capsule, title: 'ชื่อใหม่หลังผนึก' })).rejects.toBeInstanceOf(
      ImmutableCapsuleError,
    )
    expect((await repos.capsules.get(capsule.id))?.title).toBe(capsule.title)
  })

  it('rejects changing unlock time on a sealed capsule', async () => {
    const { repos } = setup()
    const capsule = makeCapsule()
    await repos.capsules.put(capsule)
    await expect(
      repos.capsules.put({ ...capsule, unlockAt: capsule.unlockAt - 1000 }),
    ).rejects.toBeInstanceOf(ImmutableCapsuleError)
  })

  it('rejects deleting sealed payload by re-writing an unsealed copy', async () => {
    const { repos } = setup()
    const capsule = makeCapsule()
    await repos.capsules.put(capsule)
    await expect(repos.capsules.put({ ...capsule, sealedAt: null })).rejects.toBeInstanceOf(
      ImmutableCapsuleError,
    )
  })

  it('lets a draft capsule be updated while unsealed', async () => {
    const { repos } = setup()
    const draft = makeCapsule({ sealedAt: null })
    await repos.capsules.put(draft)
    await repos.capsules.put({ ...draft, title: 'ชื่อที่แก้ได้' })
    expect((await repos.capsules.get(draft.id))?.title).toBe('ชื่อที่แก้ได้')
  })
})

describe('repository queries and media', () => {
  it('lists by owner and series', async () => {
    const { repos } = setup()
    await repos.capsules.put(makeCapsule({ id: 'c1', ownerId: 'u1', seriesId: 's1' }))
    await repos.capsules.put(makeCapsule({ id: 'c2', ownerId: 'u1' }))
    await repos.capsules.put(makeCapsule({ id: 'c3', ownerId: 'u2' }))
    expect((await repos.capsules.listByOwner('u1')).map((capsule) => capsule.id).sort()).toEqual([
      'c1',
      'c2',
    ])
    expect((await repos.capsules.listBySeries('s1')).map((capsule) => capsule.id)).toEqual(['c1'])
  })

  it('stores blobs and attaches them to a capsule', async () => {
    const { repos } = setup()
    const blob = new Blob(['hello'], { type: 'text/plain' })
    await repos.media.put({
      id: 'm1',
      ownerId: 'u1',
      kind: 'file',
      mimeType: 'text/plain',
      fileName: 'note.txt',
      byteSize: blob.size,
      blob,
      createdAt: NOW,
    })
    expect(await repos.media.totalBytesByOwner('u1')).toBe(5)
    await repos.media.attachToCapsule(['m1'], 'c1')
    expect((await repos.media.get('m1'))?.capsuleId).toBe('c1')
    // Blob bytes are exercised end-to-end in Playwright: fake-indexeddb in jsdom
    // does not structured-clone jsdom Blobs, so only metadata is asserted here.
    const stored = await repos.media.get('m1')
    expect(stored?.mimeType).toBe('text/plain')
    expect(stored?.fileName).toBe('note.txt')
    expect(stored?.byteSize).toBe(5)
  })

  it('stores follows and reactions by stable composite id', async () => {
    const { repos } = setup()
    await repos.follows.put({
      id: 'u1:u2',
      followerId: 'u1',
      followingId: 'u2',
      createdAt: NOW,
    })
    expect((await repos.follows.get('u1:u2'))?.followingId).toBe('u2')
    expect(await repos.follows.listFollowing('u1')).toHaveLength(1)
    expect(await repos.follows.listFollowers('u2')).toHaveLength(1)

    await repos.reactions.put({
      id: 'c1:u1',
      capsuleId: 'c1',
      userId: 'u1',
      kind: 'heart',
      createdAt: NOW,
    })
    expect(await repos.reactions.listByCapsule('c1')).toHaveLength(1)
  })

  it('clears every table for a full reset', async () => {
    const { repos } = setup()
    await repos.capsules.put(makeCapsule())
    await repos.meta.set('seed.version', 1)
    await repos.clearAll()
    expect(await repos.capsules.count()).toBe(0)
    expect(await repos.meta.get('seed.version')).toBeUndefined()
  })
})
