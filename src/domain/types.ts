/**
 * Core domain model for Public Time Capsule.
 *
 * Everything here is storage-agnostic: the same shapes are used by the local
 * IndexedDB adapter today and could be served by a real backend later (see
 * docs/FUTURE_BACKEND.md). Timestamps are epoch milliseconds; ISO strings are
 * derived at the edges for display and for the documented API contract.
 */

export type VesselKind = 'celestial' | 'memory-box' | 'sealed-letter'

export type Visibility = 'public' | 'unlisted' | 'private'

export type CapsuleStatus = 'locked' | 'open' | 'expired'

export type BlockKind = 'text' | 'image' | 'video' | 'audio' | 'file'

export type ReactionKind = 'heart' | 'spark' | 'tear' | 'star'

export type Category =
  | 'memory'
  | 'letter'
  | 'dream'
  | 'place'
  | 'person'
  | 'era'
  | 'wish'

export type Mood =
  | 'nostalgic'
  | 'hopeful'
  | 'bittersweet'
  | 'serene'
  | 'electric'
  | 'tender'

export type VesselTheme =
  | 'midnight-violet'
  | 'dawn-amber'
  | 'deep-sea'
  | 'rose-quartz'
  | 'forest-static'

export interface User {
  id: string
  handle: string
  displayName: string
  bio: string
  /** Deterministic gradient seed for the locally drawn avatar. */
  avatarSeed: string
  coverTone: VesselTheme
  createdAt: number
  isDemo: boolean
  /** PBKDF2-SHA256 hash (base64). Never a plain-text password. */
  passwordHash?: string
  /** Random per-user salt (base64). */
  passwordSalt?: string
}

export interface Session {
  id: string
  userId: string
  createdAt: number
}

export interface TextBlock {
  id: string
  type: 'text'
  text: string
  style: 'serif' | 'sans'
}

export interface MediaBlock {
  id: string
  type: 'image' | 'video' | 'audio' | 'file'
  mediaId: string
  caption: string
}

export type Block = TextBlock | MediaBlock

export interface Page {
  id: string
  title: string
  blocks: Block[]
}

export interface MediaAsset {
  id: string
  ownerId: string
  /** Set when the asset is sealed into a capsule (null/undefined for drafts). */
  capsuleId?: string
  kind: Exclude<BlockKind, 'text'>
  mimeType: string
  fileName: string
  byteSize: number
  blob: Blob
  createdAt: number
  durationMs?: number
  width?: number
  height?: number
}

export interface Capsule {
  id: string
  ownerId: string
  title: string
  /** Short public-facing preview copy, shown even before unlock. */
  teaser: string
  category: Category
  mood: Mood
  tags: string[]
  vessel: VesselKind
  theme: VesselTheme
  visibility: Visibility
  createdAt: number
  /** Epoch ms. The ONLY unlock condition (no passwords, puzzles or group gates). */
  unlockAt: number
  /** Epoch ms. When passed, the capsule is expired but never auto-deleted. */
  expiresAt?: number
  /** Epoch ms of sealing. `null` while still a draft. */
  sealedAt: number | null
  seriesId?: string
  /** 1-based episode position inside a series. */
  episode?: number
  pages: Page[]
  /** Incremented when the sealed payload is restructured by a migration. */
  schemaVersion: 1
}

/** A capsule summary never contains pages/blocks, so it is safe for feeds. */
export interface CapsuleSummary {
  id: string
  ownerId: string
  title: string
  teaser: string
  category: Category
  mood: Mood
  tags: string[]
  vessel: VesselKind
  theme: VesselTheme
  visibility: Visibility
  createdAt: number
  unlockAt: number
  expiresAt?: number
  sealedAt: number | null
  seriesId?: string
  episode?: number
  pageCount: number
  blockCount: number
}

export interface Series {
  id: string
  ownerId: string
  title: string
  description: string
  vessel: VesselKind
  theme: VesselTheme
  visibility: Visibility
  createdAt: number
}

export interface Follow {
  /** `${followerId}:${followingId}` */
  id: string
  followerId: string
  followingId: string
  createdAt: number
}

export interface Reaction {
  /** `${capsuleId}:${userId}` — one reaction per user per capsule. */
  id: string
  capsuleId: string
  userId: string
  kind: ReactionKind
  createdAt: number
}

export interface Draft {
  id: string
  ownerId: string
  /** Editable capsule payload; never public. */
  data: CapsuleDraft
  createdAt: number
  updatedAt: number
}

/** Editable shape used by the creator wizard before sealing. */
export interface CapsuleDraft {
  title: string
  teaser: string
  category: Category
  mood: Mood
  tags: string[]
  vessel: VesselKind
  theme: VesselTheme
  visibility: Visibility
  unlockAt: number
  expiresAt?: number
  seriesId?: string
  pages: Page[]
}

export interface ClockOverride {
  id: 'clock'
  /** Offset applied on top of the real clock, in ms (can be negative). */
  offsetMs: number
  updatedAt: number
}

export type ClockMode = 'real' | 'simulated'

export interface ClockState {
  mode: ClockMode
  offsetMs: number
  /** Session-only dev preview; never persisted. */
  previewOffsetMs: number
  now: number
}

export interface MetaRecord {
  key: string
  value: string | number | boolean
  updatedAt: number
}

export const VESSEL_KINDS = ['celestial', 'memory-box', 'sealed-letter'] as const satisfies readonly VesselKind[]
export const VISIBILITIES = ['public', 'unlisted', 'private'] as const satisfies readonly Visibility[]
export const REACTION_KINDS = ['heart', 'spark', 'tear', 'star'] as const satisfies readonly ReactionKind[]
export const CATEGORIES = [
  'memory',
  'letter',
  'dream',
  'place',
  'person',
  'era',
  'wish',
] as const satisfies readonly Category[]
export const MOODS = [
  'nostalgic',
  'hopeful',
  'bittersweet',
  'serene',
  'electric',
  'tender',
] as const satisfies readonly Mood[]
export const VESSEL_THEMES = [
  'midnight-violet',
  'dawn-amber',
  'deep-sea',
  'rose-quartz',
  'forest-static',
] as const satisfies readonly VesselTheme[]
