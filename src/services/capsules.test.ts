import { afterEach, describe, expect, it } from 'vitest'
import { CapsuleDatabase } from '../repositories/db'
import { createRepositories } from '../repositories/indexeddb'
import type { Repositories } from '../repositories/interfaces'
import { CapsuleService, collectMediaIds } from '../services/capsules'
import { manualClock } from '../domain/clock'
import type { CapsuleDraft, MediaAsset } from '../domain/types'
import { addCalendarYears, DAY } from '../domain/time'
import { makeCapsule, makeUser, NOW } from '../tests/fixtures'

const databases: CapsuleDatabase[] = []
let repos: Repositories

async function setup() {
  const db = new CapsuleDatabase(`svc-db-${Math.random().toString(36).slice(2)}`)
  databases.push(db)
  repos = createRepositories(db)
  await repos.users.put(makeUser({ id: 'owner', handle: 'owner' }))
  await repos.users.put(makeUser({ id: 'other', handle: 'other', displayName: 'คนอื่น' }))
  const clock = manualClock(NOW)
  return { service: new CapsuleService(repos, clock), clock }
}

afterEach(async () => {
  while (databases.length > 0) {
    const db = databases.pop()
    if (db) await db.delete()
  }
})

function draftData(overrides: Partial<CapsuleDraft> = {}): CapsuleDraft {
  return {
    title: 'แคปซูลจาก service',
    teaser: 'คำโปรยที่ยาวพอสำหรับการทดสอบ service',
    category: 'memory',
    mood: 'hopeful',
    tags: ['ทดสอบ'],
    vessel: 'celestial',
    theme: 'midnight-violet',
    visibility: 'public',
    unlockAt: NOW + 2 * DAY,
    pages: [
      {
        id: 'p1',
        title: 'หน้าแรก',
        blocks: [{ id: 'b1', type: 'text', text: 'ข้อความภายในที่ต้องถูกซ่อน', style: 'sans' }],
      },
    ],
    ...overrides,
  }
}

async function seedMedia(ownerId: string, capsuleId?: string): Promise<MediaAsset> {
  const blob = new Blob(['media-bytes'], { type: 'text/plain' })
  const asset: MediaAsset = {
    id: `media_${Math.random().toString(36).slice(2)}`,
    ownerId,
    capsuleId,
    kind: 'file',
    mimeType: 'text/plain',
    fileName: 'secret.txt',
    byteSize: blob.size,
    blob,
    createdAt: NOW,
  }
  await repos.media.put(asset)
  return asset
}

describe('capsule access through the service', () => {
  it('hides pages for a locked capsule and reveals them after the clock passes unlock', async () => {
    const { service, clock } = await setup()
    await repos.capsules.put(makeCapsule({ ownerId: 'owner' }))

    const locked = await service.getAccess('cap_test', null)
    expect(locked.kind).toBe('locked')
    expect(JSON.stringify(locked)).not.toContain('ข้อความภายใน')

    clock.set(NOW + 10 * DAY + 1)
    const open = await service.getAccess('cap_test', null)
    expect(open.kind).toBe('open')
    if (open.kind === 'open') expect(open.capsule.pages[0].blocks).toHaveLength(1)
  })

  it('refuses to serve media attached to a locked capsule', async () => {
    const { service, clock } = await setup()
    const capsule = makeCapsule({ id: 'locked-media', ownerId: 'owner' })
    await repos.capsules.put(capsule)
    const asset = await seedMedia('owner', capsule.id)

    expect(await service.getMediaForViewer(asset.id, null)).toBeNull()
    clock.set(NOW + 11 * DAY)
    const loaded = await service.getMediaForViewer(asset.id, null)
    expect(loaded?.id).toBe(asset.id)
    expect(loaded?.fileName).toBe('secret.txt')
  })

  it('serves unsealed draft media only to its owner', async () => {
    const { service } = await setup()
    const asset = await seedMedia('owner')
    expect(await service.getMediaForViewer(asset.id, 'owner')).not.toBeNull()
    expect(await service.getMediaForViewer(asset.id, 'other')).toBeNull()
  })

  it('never includes private or unlisted capsules in discovery', async () => {
    const { service } = await setup()
    await repos.capsules.put(makeCapsule({ id: 'pub', visibility: 'public' }))
    await repos.capsules.put(makeCapsule({ id: 'unl', visibility: 'unlisted' }))
    await repos.capsules.put(makeCapsule({ id: 'priv', visibility: 'private' }))
    const discoverable = await service.listDiscoverable(null)
    expect(discoverable.map((capsule) => capsule.id)).toEqual(['pub'])
  })

  it('picks random capsules only from the discoverable pool', async () => {
    const { service } = await setup()
    await repos.capsules.put(makeCapsule({ id: 'pub', visibility: 'public' }))
    await repos.capsules.put(makeCapsule({ id: 'unl', visibility: 'unlisted' }))
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const picked = await service.pickRandom(null)
      expect(picked?.id).toBe('pub')
    }
  })
})

describe('draft sealing', () => {
  it('creates an immutable capsule, attaches media and removes the draft', async () => {
    const { service } = await setup()
    const asset = await seedMedia('owner')
    const draft = await service.saveDraft('owner', null, {
      ...draftData(),
      pages: [
        {
          id: 'p1',
          title: 'หน้าแรก',
          blocks: [
            { id: 'b1', type: 'text', text: 'ข้อความ', style: 'sans' },
            { id: 'b2', type: 'file', mediaId: asset.id, caption: 'ไฟล์แนบ' },
          ],
        },
      ],
    })
    const capsule = await service.sealDraft('owner', draft.id)

    expect(capsule.sealedAt).toBe(NOW)
    expect(capsule.title).toBe('แคปซูลจาก service')
    expect(await service.getDraft('owner', draft.id)).toBeNull()
    expect(collectMediaIds(capsule.pages)).toEqual([asset.id])
    expect((await repos.media.get(asset.id))?.capsuleId).toBe(capsule.id)
    expect(await repos.capsules.get(capsule.id)).toMatchObject({ id: capsule.id })
  })

  it('rejects an invalid draft and keeps it editable', async () => {
    const { service } = await setup()
    const draft = await service.saveDraft('owner', null, draftData({ title: 'ก' }))
    await expect(service.sealDraft('owner', draft.id)).rejects.toThrow()
    expect(await service.getDraft('owner', draft.id)).not.toBeNull()
  })

  it('rejects an unlock moment more than 100 years away', async () => {
    const { service } = await setup()
    const draft = await service.saveDraft(
      'owner',
      null,
      draftData({ unlockAt: addCalendarYears(NOW, 101) }),
    )
    await expect(service.sealDraft('owner', draft.id)).rejects.toThrow()
  })

  it('refuses to seal a draft owned by somebody else', async () => {
    const { service } = await setup()
    const draft = await service.saveDraft('other', null, draftData())
    await expect(service.sealDraft('owner', draft.id)).rejects.toThrow()
  })

  it('rejects sealing media that the owner does not own', async () => {
    const { service } = await setup()
    const asset = await seedMedia('other')
    const draft = await service.saveDraft('owner', null, {
      ...draftData(),
      pages: [
        {
          id: 'p1',
          title: '',
          blocks: [{ id: 'b2', type: 'file', mediaId: asset.id, caption: '' }],
        },
      ],
    })
    await expect(service.sealDraft('owner', draft.id)).rejects.toThrow()
  })

  it('assigns sequential episode numbers inside a series', async () => {
    const { service } = await setup()
    await repos.series.put({
      id: 'series_1',
      ownerId: 'owner',
      title: 'ซีรีส์ทดสอบ',
      description: '',
      vessel: 'celestial',
      theme: 'deep-sea',
      visibility: 'public',
      createdAt: NOW,
    })
    const first = await service.saveDraft('owner', null, draftData({ seriesId: 'series_1' }))
    const second = await service.saveDraft('owner', null, draftData({ seriesId: 'series_1' }))
    const capOne = await service.sealDraft('owner', first.id)
    const capTwo = await service.sealDraft('owner', second.id)
    expect(capOne.episode).toBe(1)
    expect(capTwo.episode).toBe(2)
    const series = await service.getSeries('series_1', null)
    expect(series?.episodes.map((episode) => episode.id)).toEqual([capOne.id, capTwo.id])
  })
})

describe('social actions', () => {
  it('toggles reactions and counts them per kind', async () => {
    const { service } = await setup()
    await repos.capsules.put(makeCapsule({ id: 'open_cap', unlockAt: NOW - DAY }))

    let summary = await service.toggleReaction('open_cap', 'owner', 'heart')
    expect(summary.counts.heart).toBe(1)
    expect(summary.mine).toBe('heart')

    summary = await service.toggleReaction('open_cap', 'owner', 'star')
    expect(summary.counts.heart).toBe(0)
    expect(summary.mine).toBe('star')

    summary = await service.toggleReaction('open_cap', 'owner', 'star')
    expect(summary.total).toBe(0)
    expect(summary.mine).toBeNull()
  })

  it('refuses reactions on a locked capsule and without a user', async () => {
    const { service } = await setup()
    await repos.capsules.put(makeCapsule({ id: 'locked_cap' }))
    await expect(service.toggleReaction('locked_cap', 'owner', 'heart')).rejects.toThrow()
    await expect(service.toggleReaction('locked_cap', null, 'heart')).rejects.toThrow()
  })

  it('follows and unfollows, but never follows yourself', async () => {
    const { service } = await setup()
    const target = await repos.users.get('other')
    expect(target).toBeDefined()
    expect(await service.toggleFollow('owner', target!)).toBe(true)
    expect(await service.followState('owner', 'other')).toBe(true)
    expect(await service.toggleFollow('owner', target!)).toBe(false)
    const self = await repos.users.get('owner')
    await expect(service.toggleFollow('owner', self!)).rejects.toThrow()
  })

  it('counts followers and following on a profile', async () => {
    const { service } = await setup()
    const target = await repos.users.get('other')
    await service.toggleFollow('owner', target!)
    const profile = await service.getProfile('other', 'owner')
    expect(profile?.followers).toBe(1)
    expect(profile?.isFollowing).toBe(true)
  })
})

describe('home and profile aggregation', () => {
  it('separates upcoming from recently opened capsules', async () => {
    const { service } = await setup()
    await repos.capsules.put(makeCapsule({ id: 'later', unlockAt: NOW + 5 * DAY }))
    await repos.capsules.put(
      makeCapsule({
        id: 'earlier',
        unlockAt: NOW - 2 * DAY,
        createdAt: NOW - 6 * DAY,
        sealedAt: NOW - 6 * DAY,
      }),
    )
    const home = await service.getHomeData(null)
    expect(home.upcoming.map((capsule) => capsule.id)).toContain('later')
    expect(home.recentlyOpened.map((capsule) => capsule.id)).toContain('earlier')
    expect(home.stats.capsules).toBe(2)
  })

  it('keeps private capsules out of another user profile view', async () => {
    const { service } = await setup()
    await repos.capsules.put(makeCapsule({ id: 'priv', ownerId: 'owner', visibility: 'private' }))
    const asOther = await service.getProfile('owner', 'other')
    expect(asOther?.capsules).toHaveLength(0)
    const asOwner = await service.getProfile('owner', 'owner')
    expect(asOwner?.capsules).toHaveLength(1)
  })
})
