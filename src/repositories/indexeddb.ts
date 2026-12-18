import type { CapsuleDatabase } from './db'
import type { ClockOverride, Draft, Follow, MediaAsset, MetaRecord, Series, Session, User } from '../domain/types'
import type {
  CapsuleRepository,
  ClockRepository,
  DraftRepository,
  FollowRepository,
  MediaRepository,
  MetaRepository,
  ReactionRepository,
  Repositories,
  SeriesRepository,
  SessionRepository,
  UserRepository,
} from './interfaces'
import { ImmutableCapsuleError } from './interfaces'
import type { Capsule, Reaction } from '../domain/types'

class IndexedDbUserRepository implements UserRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  list(): Promise<User[]> {
    return this.database.users.orderBy('createdAt').toArray()
  }
  get(id: string): Promise<User | undefined> {
    return this.database.users.get(id)
  }
  byHandle(handle: string): Promise<User | undefined> {
    return this.database.users.where('handle').equals(handle.toLowerCase()).first()
  }
  async put(user: User): Promise<void> {
    await this.database.users.put(user)
  }
  listDemo(): Promise<User[]> {
    return this.database.users.filter((user) => user.isDemo).toArray()
  }
}

class IndexedDbSessionRepository implements SessionRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  get(id: string): Promise<Session | undefined> {
    return this.database.sessions.get(id)
  }
  async put(session: Session): Promise<void> {
    await this.database.sessions.put(session)
  }
  async remove(id: string): Promise<void> {
    await this.database.sessions.delete(id)
  }
  async removeForUser(userId: string): Promise<void> {
    await this.database.sessions.where('userId').equals(userId).delete()
  }
}

function contentFingerprint(capsule: Capsule): string {
  return JSON.stringify({
    ownerId: capsule.ownerId,
    title: capsule.title,
    teaser: capsule.teaser,
    category: capsule.category,
    mood: capsule.mood,
    tags: capsule.tags,
    vessel: capsule.vessel,
    theme: capsule.theme,
    visibility: capsule.visibility,
    createdAt: capsule.createdAt,
    unlockAt: capsule.unlockAt,
    expiresAt: capsule.expiresAt,
    sealedAt: capsule.sealedAt,
    seriesId: capsule.seriesId,
    episode: capsule.episode,
    pages: capsule.pages,
  })
}

class IndexedDbCapsuleRepository implements CapsuleRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  get(id: string): Promise<Capsule | undefined> {
    return this.database.capsules.get(id)
  }
  listAll(): Promise<Capsule[]> {
    return this.database.capsules.toArray()
  }
  listByOwner(ownerId: string): Promise<Capsule[]> {
    return this.database.capsules.where('ownerId').equals(ownerId).toArray()
  }
  listBySeries(seriesId: string): Promise<Capsule[]> {
    return this.database.capsules.where('seriesId').equals(seriesId).toArray()
  }
  async put(capsule: Capsule): Promise<void> {
    const existing = await this.database.capsules.get(capsule.id)
    // Defense in depth: a sealed capsule's payload can never be rewritten.
    if (existing && existing.sealedAt !== null) {
      if (contentFingerprint(existing) !== contentFingerprint(capsule)) {
        throw new ImmutableCapsuleError(capsule.id)
      }
    }
    await this.database.capsules.put(capsule)
  }
  async remove(id: string): Promise<void> {
    await this.database.capsules.delete(id)
  }
  count(): Promise<number> {
    return this.database.capsules.count()
  }
}

class IndexedDbMediaRepository implements MediaRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  get(id: string): Promise<MediaAsset | undefined> {
    return this.database.media.get(id)
  }
  async put(asset: MediaAsset): Promise<void> {
    await this.database.media.put(asset)
  }
  async remove(id: string): Promise<void> {
    await this.database.media.delete(id)
  }
  listByOwner(ownerId: string): Promise<MediaAsset[]> {
    return this.database.media.where('ownerId').equals(ownerId).toArray()
  }
  async totalBytesByOwner(ownerId: string): Promise<number> {
    const assets = await this.listByOwner(ownerId)
    return assets.reduce((sum, asset) => sum + asset.byteSize, 0)
  }
  async attachToCapsule(ids: string[], capsuleId: string): Promise<void> {
    await this.database.transaction('rw', this.database.media, async () => {
      for (const id of ids) {
        await this.database.media.update(id, { capsuleId })
      }
    })
  }
  async clear(): Promise<void> {
    await this.database.media.clear()
  }
}

class IndexedDbSeriesRepository implements SeriesRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  list(): Promise<Series[]> {
    return this.database.series.orderBy('createdAt').toArray()
  }
  get(id: string): Promise<Series | undefined> {
    return this.database.series.get(id)
  }
  listByOwner(ownerId: string): Promise<Series[]> {
    return this.database.series.where('ownerId').equals(ownerId).toArray()
  }
  async put(series: Series): Promise<void> {
    await this.database.series.put(series)
  }
  async remove(id: string): Promise<void> {
    await this.database.series.delete(id)
  }
}

class IndexedDbFollowRepository implements FollowRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  list(): Promise<Follow[]> {
    return this.database.follows.toArray()
  }
  get(id: string): Promise<Follow | undefined> {
    return this.database.follows.get(id)
  }
  listFollowing(userId: string): Promise<Follow[]> {
    return this.database.follows.where('followerId').equals(userId).toArray()
  }
  listFollowers(userId: string): Promise<Follow[]> {
    return this.database.follows.where('followingId').equals(userId).toArray()
  }
  async put(follow: Follow): Promise<void> {
    await this.database.follows.put(follow)
  }
  async remove(id: string): Promise<void> {
    await this.database.follows.delete(id)
  }
}

class IndexedDbReactionRepository implements ReactionRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  listByCapsule(capsuleId: string): Promise<Reaction[]> {
    return this.database.reactions.where('capsuleId').equals(capsuleId).toArray()
  }
  listByUser(userId: string): Promise<Reaction[]> {
    return this.database.reactions.where('userId').equals(userId).toArray()
  }
  get(capsuleId: string, userId: string): Promise<Reaction | undefined> {
    return this.database.reactions.get(`${capsuleId}:${userId}`)
  }
  async put(reaction: Reaction): Promise<void> {
    await this.database.reactions.put(reaction)
  }
  async remove(id: string): Promise<void> {
    await this.database.reactions.delete(id)
  }
}

class IndexedDbDraftRepository implements DraftRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  get(id: string): Promise<Draft | undefined> {
    return this.database.drafts.get(id)
  }
  listByOwner(ownerId: string): Promise<Draft[]> {
    return this.database.drafts.where('ownerId').equals(ownerId).toArray()
  }
  async put(draft: Draft): Promise<void> {
    await this.database.drafts.put(draft)
  }
  async remove(id: string): Promise<void> {
    await this.database.drafts.delete(id)
  }
}

class IndexedDbMetaRepository implements MetaRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  async get<T extends MetaRecord['value']>(key: string): Promise<T | undefined> {
    const record = await this.database.meta.get(key)
    return record?.value as T | undefined
  }
  async set(key: string, value: MetaRecord['value']): Promise<void> {
    await this.database.meta.put({ key, value, updatedAt: Date.now() })
  }
  async remove(key: string): Promise<void> {
    await this.database.meta.delete(key)
  }
  async clear(): Promise<void> {
    await this.database.meta.clear()
  }
}

class IndexedDbClockRepository implements ClockRepository {
  private readonly database: CapsuleDatabase
  constructor(database: CapsuleDatabase) {
    this.database = database
  }
  get(): Promise<ClockOverride | undefined> {
    return this.database.clock.get('clock')
  }
  async set(override: ClockOverride): Promise<void> {
    await this.database.clock.put(override)
  }
  async clear(): Promise<void> {
    await this.database.clock.delete('clock')
  }
}

export function createRepositories(database: CapsuleDatabase): Repositories {
  return {
    users: new IndexedDbUserRepository(database),
    sessions: new IndexedDbSessionRepository(database),
    capsules: new IndexedDbCapsuleRepository(database),
    media: new IndexedDbMediaRepository(database),
    series: new IndexedDbSeriesRepository(database),
    follows: new IndexedDbFollowRepository(database),
    reactions: new IndexedDbReactionRepository(database),
    drafts: new IndexedDbDraftRepository(database),
    meta: new IndexedDbMetaRepository(database),
    clock: new IndexedDbClockRepository(database),
    async clearAll(): Promise<void> {
      await database.transaction(
        'rw',
        [
          database.users,
          database.sessions,
          database.capsules,
          database.media,
          database.series,
          database.follows,
          database.reactions,
          database.drafts,
          database.meta,
          database.clock,
        ],
        async () => {
          await Promise.all([
            database.users.clear(),
            database.sessions.clear(),
            database.capsules.clear(),
            database.media.clear(),
            database.series.clear(),
            database.follows.clear(),
            database.reactions.clear(),
            database.drafts.clear(),
            database.meta.clear(),
            database.clock.clear(),
          ])
        },
      )
    },
  }
}

export type { Repositories }
