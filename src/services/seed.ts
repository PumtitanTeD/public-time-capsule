import type { Repositories } from '../repositories/interfaces'
import type { Capsule, MediaAsset, Page, Reaction, Series, User } from '../domain/types'
import type {
  SeedCapsuleSpec,
  SeedMediaKey,
  SeedMoment,
  SeedUserSpec,
} from '../data/seed-types'
import { buildSeedSpecs } from '../data/seed-content'
import { addCalendarYears, DAY, MINUTE } from '../domain/time'
import { newId } from '../domain/ids'
import { DEMO_PASSWORD, hashPassword } from './crypto'

export const SEED_VERSION = 1
export const SEED_META_KEY = 'seed.version'
export const DEMO_VIEWER_HANDLE = 'visitor'

const DEMO_MEDIA: Record<
  SeedMediaKey,
  { file: string; mimeType: string; kind: MediaAsset['kind'] }
> = {
  nebula: { file: 'memory-nebula-01.jpg', mimeType: 'image/jpeg', kind: 'image' },
  bloom: { file: 'memory-bloom-02.jpg', mimeType: 'image/jpeg', kind: 'image' },
  shore: { file: 'memory-shore-03.jpg', mimeType: 'image/jpeg', kind: 'image' },
  letter: { file: 'memory-letter-04.jpg', mimeType: 'image/jpeg', kind: 'image' },
  film: { file: 'capsule-film.webm', mimeType: 'video/webm', kind: 'video' },
  ambient: { file: 'ambient-loop.wav', mimeType: 'audio/wav', kind: 'audio' },
  note: { file: 'notes-2569.txt', mimeType: 'text/plain', kind: 'file' },
}

export type MediaLoader = (key: SeedMediaKey) => Promise<Blob | null>

/** Default loader: everything is served from this same localhost origin. */
export const fetchMediaLoader: MediaLoader = async (key) => {
  try {
    const response = await fetch(`/demo/${DEMO_MEDIA[key].file}`)
    if (!response.ok) return null
    const blob = await response.blob()
    return blob.size > 0 ? blob : null
  } catch {
    return null
  }
}

function resolveMoment(
  moment: SeedMoment,
  context: { now: number; createdAt: number; unlockAt: number },
): number {
  switch (moment.at) {
    case 'now':
      return context.now + moment.minutes * MINUTE
    case 'createdAt':
      return addCalendarYears(context.createdAt, moment.years)
    case 'unlockAt':
      return context.unlockAt + moment.days * DAY
    default:
      return context.now
  }
}

function buildUser(spec: SeedUserSpec, passwordHash: string, salt: string, now: number, index: number): User {
  return {
    id: `seed_user_${spec.key}`,
    handle: spec.handle,
    displayName: spec.displayName,
    bio: spec.bio,
    avatarSeed: spec.avatarSeed,
    coverTone: spec.coverTone,
    createdAt: now - (400 - index * 30) * DAY,
    isDemo: true,
    passwordHash,
    passwordSalt: salt,
  }
}

interface SeedBuildResult {
  users: User[]
  series: Series[]
  capsules: Capsule[]
  media: MediaAsset[]
}

const seedInFlight = new WeakMap<Repositories, Promise<{ seeded: boolean; capsules: number; media: number }>>()

/**
 * Idempotent seeding. React StrictMode mounts effects twice in development, and
 * two concurrent seeds would collide with the sealed-capsule immutability guard,
 * so concurrent calls share one in-flight promise per repository instance.
 */
export function seedDemoData(
  repos: Repositories,
  options: { now?: number; mediaLoader?: MediaLoader } = {},
): Promise<{ seeded: boolean; capsules: number; media: number }> {
  const running = seedInFlight.get(repos)
  if (running) return running
  const task = runSeed(repos, options).finally(() => {
    seedInFlight.delete(repos)
  })
  seedInFlight.set(repos, task)
  return task
}

async function runSeed(
  repos: Repositories,
  options: { now?: number; mediaLoader?: MediaLoader },
): Promise<{ seeded: boolean; capsules: number; media: number }> {
  const existingVersion = await repos.meta.get<number>(SEED_META_KEY)
  if (existingVersion === SEED_VERSION) {
    return { seeded: false, capsules: await repos.capsules.count(), media: 0 }
  }
  const now = options.now ?? Date.now()
  const loader = options.mediaLoader ?? fetchMediaLoader
  const bundle = buildSeedSpecs(now)

  const credentials = await Promise.all(
    bundle.users.map(async (spec) => {
      const { hash, salt } = await hashPassword(DEMO_PASSWORD)
      return { spec, hash, salt }
    }),
  )

  const users = credentials.map((entry, index) =>
    buildUser(entry.spec, entry.hash, entry.salt, now, index),
  )
  const viewer: User = {
    id: 'seed_user_viewer',
    handle: DEMO_VIEWER_HANDLE,
    displayName: 'ผู้มาเยือนท้องฟ้า',
    bio: 'บัญชีตัวอย่างสำหรับอ่านและกดรีแอ็กชัน — ไม่มีแคปซูลของตัวเอง',
    avatarSeed: 'visitor',
    coverTone: 'deep-sea',
    createdAt: now - 20 * DAY,
    isDemo: true,
  }
  const viewerCredentials = await hashPassword(DEMO_PASSWORD)
  viewer.passwordHash = viewerCredentials.hash
  viewer.passwordSalt = viewerCredentials.salt
  const allUsers = [...users, viewer]

  for (const user of allUsers) await repos.users.put(user)

  const userByKey = new Map(bundle.users.map((spec, index) => [spec.key, users[index]]))
  const seriesRecords: Series[] = bundle.series.map((spec) => ({
    id: `seed_series_${spec.key}`,
    ownerId: userByKey.get(spec.ownerKey)?.id ?? users[0].id,
    title: spec.title,
    description: spec.description,
    vessel: spec.vessel,
    theme: spec.theme,
    visibility: spec.visibility,
    createdAt: now - 120 * DAY,
  }))
  for (const series of seriesRecords) await repos.series.put(series)

  const mediaCache = new Map<SeedMediaKey, Blob | null>()
  const result: SeedBuildResult = { users: allUsers, series: seriesRecords, capsules: [], media: [] }

  for (const spec of bundle.capsules) {
    const owner = userByKey.get(spec.ownerKey)
    if (!owner) continue
    const createdAt = now - spec.createdAtDaysAgo * DAY
    const unlockAt = resolveMoment(spec.unlock, { now, createdAt, unlockAt: 0 })
    const expiresAt = spec.expires
      ? resolveMoment(spec.expires, { now, createdAt, unlockAt })
      : undefined
    const capsule = await buildCapsule({
      spec,
      owner,
      createdAt,
      unlockAt,
      expiresAt,
      repos,
      mediaCache,
      loader,
      mediaOut: result.media,
    })
    result.capsules.push(capsule)
    // Seed records are owned by the seeder: replace a partial previous attempt
    // instead of tripping the sealed-immutability guard.
    await repos.capsules.remove(capsule.id)
    await repos.capsules.put(capsule)
  }

  for (const follow of bundle.follows) {
    const follower = userByKey.get(follow.followerKey)
    const following = userByKey.get(follow.followingKey)
    if (!follower || !following || follower.id === following.id) continue
    await repos.follows.put({
      id: `${follower.id}:${following.id}`,
      followerId: follower.id,
      followingId: following.id,
      createdAt: now - 30 * DAY,
    })
  }

  const capsuleByKey = new Map(bundle.capsules.map((spec, index) => [spec.key, result.capsules[index]]))
  for (const reaction of bundle.reactions) {
    const capsule = capsuleByKey.get(reaction.capsuleKey)
    const user = userByKey.get(reaction.userKey)
    if (!capsule || !user) continue
    const record: Reaction = {
      id: `${capsule.id}:${user.id}`,
      capsuleId: capsule.id,
      userId: user.id,
      kind: reaction.kind,
      createdAt: now - 5 * DAY,
    }
    await repos.reactions.put(record)
  }

  await repos.meta.set(SEED_META_KEY, SEED_VERSION)
  await repos.meta.set('seed.seededAt', now)
  return { seeded: true, capsules: result.capsules.length, media: result.media.length }
}

async function buildCapsule(input: {
  spec: SeedCapsuleSpec
  owner: User
  createdAt: number
  unlockAt: number
  expiresAt?: number
  repos: Repositories
  mediaCache: Map<SeedMediaKey, Blob | null>
  loader: MediaLoader
  mediaOut: MediaAsset[]
}): Promise<Capsule> {
  const { spec, owner, createdAt, unlockAt, expiresAt, repos, mediaCache, loader, mediaOut } = input
  const pages: Page[] = []
  let mediaIndex = 0
  for (const [pageIndex, pageSpec] of spec.pages.entries()) {
    const blocks = []
    let blockIndex = 0
    for (const blockSpec of pageSpec.blocks) {
      if (blockSpec.type === 'text') {
        blocks.push({
          id: `seed_block_${spec.key}_${pageIndex}_${blockIndex}`,
          type: 'text' as const,
          text: blockSpec.text,
          style: blockSpec.style ?? 'serif',
        })
      } else {
        const mediaKey = blockSpec.media
        if (!mediaCache.has(mediaKey)) mediaCache.set(mediaKey, await loader(mediaKey))
        const blob = mediaCache.get(mediaKey)
        const meta = DEMO_MEDIA[mediaKey]
        if (!blob) {
          // Media could not be produced locally — keep the story readable and
          // skip only the attachment instead of failing the whole seed.
          blocks.push({
            id: `seed_block_${spec.key}_${pageIndex}_${blockIndex}`,
            type: 'text' as const,
            text: `[ไฟล์ตัวอย่าง "${meta.file}" ยังไม่ถูกสร้างในเครื่องนี้ — รัน npm run seed:media เพื่อสร้างใหม่]`,
            style: 'sans' as const,
          })
          blockIndex += 1
          continue
        }
        const asset: MediaAsset = {
          id: `seed_media_${spec.key}_${mediaIndex}`,
          ownerId: owner.id,
          capsuleId: `seed_cap_${spec.key}`,
          kind: meta.kind,
          mimeType: meta.mimeType,
          fileName: meta.file,
          byteSize: blob.size,
          blob,
          createdAt,
        }
        mediaIndex += 1
        mediaOut.push(asset)
        await repos.media.put(asset)
        blocks.push({
          id: `seed_block_${spec.key}_${pageIndex}_${blockIndex}`,
          type: meta.kind,
          mediaId: asset.id,
          caption: blockSpec.caption ?? '',
        })
      }
      blockIndex += 1
    }
    pages.push({
      id: `seed_page_${spec.key}_${pageIndex}`,
      title: pageSpec.title ?? '',
      blocks,
    })
  }

  return {
    id: `seed_cap_${spec.key}`,
    ownerId: owner.id,
    title: spec.title,
    teaser: spec.teaser,
    category: spec.category,
    mood: spec.mood,
    tags: spec.tags,
    vessel: spec.vessel,
    theme: spec.theme,
    visibility: spec.visibility,
    createdAt,
    unlockAt,
    expiresAt,
    sealedAt: createdAt + 30 * MINUTE,
    seriesId: spec.seriesKey ? `seed_series_${spec.seriesKey}` : undefined,
    episode: spec.episode,
    pages,
    schemaVersion: 1,
  }
}

/** Wipes every table (users included) and re-seeds the demo world. */
export async function resetAllData(
  repos: Repositories,
  options: { now?: number; mediaLoader?: MediaLoader } = {},
): Promise<{ seeded: boolean; capsules: number; media: number }> {
  await repos.clearAll()
  return seedDemoData(repos, options)
}

export interface DemoAccount {
  handle: string
  displayName: string
  bio: string
  id: string
}

export function demoPassword(): string {
  return DEMO_PASSWORD
}

export function mediaManifest(): typeof DEMO_MEDIA {
  return DEMO_MEDIA
}

export function freshId(prefix: string): string {
  return newId(prefix)
}
