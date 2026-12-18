import Dexie, { type Table } from 'dexie'
import type {
  Capsule,
  ClockOverride,
  Draft,
  Follow,
  MediaAsset,
  MetaRecord,
  Reaction,
  Series,
  Session,
  User,
} from '../domain/types'

/**
 * IndexedDB schema. Blobs live in the `media` table next to their metadata so a
 * capsule can be rendered offline with no network and no object-URL leaks from
 * a global cache.
 */
export class CapsuleDatabase extends Dexie {
  users!: Table<User, string>
  sessions!: Table<Session, string>
  capsules!: Table<Capsule, string>
  media!: Table<MediaAsset, string>
  series!: Table<Series, string>
  follows!: Table<Follow, string>
  reactions!: Table<Reaction, string>
  drafts!: Table<Draft, string>
  meta!: Table<MetaRecord, string>
  clock!: Table<ClockOverride, string>

  constructor(name = 'public-time-capsule') {
    super(name)
    this.version(1).stores({
      users: 'id, &handle, isDemo, createdAt',
      sessions: 'id, userId, createdAt',
      capsules: 'id, ownerId, visibility, unlockAt, expiresAt, seriesId, createdAt, sealedAt, *tags',
      media: 'id, ownerId, capsuleId, kind, createdAt',
      series: 'id, ownerId, visibility, createdAt',
      follows: 'id, followerId, followingId, createdAt',
      reactions: 'id, capsuleId, userId, kind, createdAt',
      drafts: 'id, ownerId, updatedAt',
      meta: 'key',
      clock: 'id',
    })
  }
}

export const db = new CapsuleDatabase()

export const SESSION_STORAGE_KEY = 'ptc.session'
export const CLOCK_STORAGE_KEY = 'ptc.clock.offset'
export const PREFERENCES_STORAGE_KEY = 'ptc.preferences'
