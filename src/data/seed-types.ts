import type {
  Category,
  Mood,
  ReactionKind,
  VesselKind,
  VesselTheme,
  Visibility,
} from '../domain/types'

/**
 * Declarative seed specification. `buildSeedSpecs(now)` in data/seed-content.ts
 * produces these; the seed service resolves them into domain records and Blobs.
 * Keeping the content declarative makes the seed idempotent and easy to review.
 */

export type SeedUserKey = 'mai' | 'nop' | 'jin'
export type SeedSeriesKey = 's1' | 's2'

/** Locally bundled media that the seed may attach to capsule blocks. */
export type SeedMediaKey = 'nebula' | 'bloom' | 'shore' | 'letter' | 'film' | 'ambient' | 'note'

export type SeedMoment =
  | { at: 'now'; minutes: number }
  | { at: 'createdAt'; years: number }
  | { at: 'unlockAt'; days: number }

export type SeedBlockSpec =
  | {
      type: 'text'
      text: string
      style?: 'serif' | 'sans'
    }
  | {
      type: 'image' | 'video' | 'audio' | 'file'
      media: SeedMediaKey
      caption?: string
    }

export interface SeedPageSpec {
  title?: string
  blocks: SeedBlockSpec[]
}

export interface SeedUserSpec {
  key: SeedUserKey
  handle: string
  displayName: string
  bio: string
  avatarSeed: string
  coverTone: VesselTheme
}

export interface SeedSeriesSpec {
  key: SeedSeriesKey
  ownerKey: SeedUserKey
  title: string
  description: string
  vessel: VesselKind
  theme: VesselTheme
  visibility: Visibility
}

export interface SeedCapsuleSpec {
  key: string
  ownerKey: SeedUserKey
  title: string
  teaser: string
  category: Category
  mood: Mood
  tags: string[]
  vessel: VesselKind
  theme: VesselTheme
  visibility: Visibility
  /** How long before "now" the capsule was created (fractional allowed). */
  createdAtDaysAgo: number
  /** Unlock moment. `{ at: 'now', minutes: 45 }` = opens in 45 minutes. */
  unlock: SeedMoment
  /** Optional expiry window; must resolve after the unlock moment. */
  expires?: SeedMoment
  seriesKey?: SeedSeriesKey
  episode?: number
  pages: SeedPageSpec[]
}

export interface SeedFollowSpec {
  followerKey: SeedUserKey
  followingKey: SeedUserKey
}

export interface SeedReactionSpec {
  capsuleKey: string
  userKey: SeedUserKey
  kind: ReactionKind
}

export interface SeedBundle {
  users: SeedUserSpec[]
  series: SeedSeriesSpec[]
  capsules: SeedCapsuleSpec[]
  follows: SeedFollowSpec[]
  reactions: SeedReactionSpec[]
}
