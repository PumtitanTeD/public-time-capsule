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
 * Storage-agnostic contracts. The IndexedDB adapter is the only implementation
 * shipped in this prototype; docs/FUTURE_BACKEND.md maps each method to the
 * HTTP endpoint a real backend would expose.
 */

export interface UserRepository {
  list(): Promise<User[]>
  get(id: string): Promise<User | undefined>
  byHandle(handle: string): Promise<User | undefined>
  put(user: User): Promise<void>
  listDemo(): Promise<User[]>
}

export interface SessionRepository {
  get(id: string): Promise<Session | undefined>
  put(session: Session): Promise<void>
  remove(id: string): Promise<void>
  removeForUser(userId: string): Promise<void>
}

export interface CapsuleRepository {
  get(id: string): Promise<Capsule | undefined>
  listAll(): Promise<Capsule[]>
  listByOwner(ownerId: string): Promise<Capsule[]>
  listBySeries(seriesId: string): Promise<Capsule[]>
  /** Rejects any write that would mutate an already-sealed capsule. */
  put(capsule: Capsule): Promise<void>
  remove(id: string): Promise<void>
  count(): Promise<number>
}

export interface MediaRepository {
  get(id: string): Promise<MediaAsset | undefined>
  put(asset: MediaAsset): Promise<void>
  remove(id: string): Promise<void>
  listByOwner(ownerId: string): Promise<MediaAsset[]>
  /** Bytes stored by this owner (used for the local quota display). */
  totalBytesByOwner(ownerId: string): Promise<number>
  attachToCapsule(ids: string[], capsuleId: string): Promise<void>
  clear(): Promise<void>
}

export interface SeriesRepository {
  list(): Promise<Series[]>
  get(id: string): Promise<Series | undefined>
  listByOwner(ownerId: string): Promise<Series[]>
  put(series: Series): Promise<void>
  remove(id: string): Promise<void>
}

export interface FollowRepository {
  list(): Promise<Follow[]>
  get(id: string): Promise<Follow | undefined>
  listFollowing(userId: string): Promise<Follow[]>
  listFollowers(userId: string): Promise<Follow[]>
  put(follow: Follow): Promise<void>
  remove(id: string): Promise<void>
}

export interface ReactionRepository {
  listByCapsule(capsuleId: string): Promise<Reaction[]>
  listByUser(userId: string): Promise<Reaction[]>
  get(capsuleId: string, userId: string): Promise<Reaction | undefined>
  put(reaction: Reaction): Promise<void>
  remove(id: string): Promise<void>
}

export interface DraftRepository {
  get(id: string): Promise<Draft | undefined>
  listByOwner(ownerId: string): Promise<Draft[]>
  put(draft: Draft): Promise<void>
  remove(id: string): Promise<void>
}

export interface MetaRepository {
  get<T extends MetaRecord['value']>(key: string): Promise<T | undefined>
  set(key: string, value: MetaRecord['value']): Promise<void>
  remove(key: string): Promise<void>
  clear(): Promise<void>
}

export interface ClockRepository {
  get(): Promise<ClockOverride | undefined>
  set(override: ClockOverride): Promise<void>
  clear(): Promise<void>
}

export interface Repositories {
  users: UserRepository
  sessions: SessionRepository
  capsules: CapsuleRepository
  media: MediaRepository
  series: SeriesRepository
  follows: FollowRepository
  reactions: ReactionRepository
  drafts: DraftRepository
  meta: MetaRepository
  clock: ClockRepository
  /** Development-only wipe used by Settings → Reset demo data. */
  clearAll(): Promise<void>
}

export class ImmutableCapsuleError extends Error {
  constructor(id: string) {
    super(`Capsule ${id} is sealed and cannot be modified`)
    this.name = 'ImmutableCapsuleError'
  }
}
