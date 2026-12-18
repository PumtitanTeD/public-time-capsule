import { computeStatus } from './clock'
import { summarize } from './labels'
import type { Capsule, CapsuleSummary, CapsuleStatus, User } from './types'

/**
 * Who may see a capsule at all. This is deliberately separate from *content*
 * access: a private capsule is forbidden, an unlisted capsule is reachable by
 * direct link, a public one is discoverable.
 */
export function canViewCapsule(
  capsule: Pick<Capsule, 'ownerId' | 'visibility'>,
  viewerId: string | null,
): boolean {
  if (viewerId && capsule.ownerId === viewerId) return true
  if (capsule.visibility === 'private') return false
  return capsule.visibility === 'public' || capsule.visibility === 'unlisted'
}

/**
 * Discovery surfaces (feed, timeline, random, search) only ever contain public
 * capsules. Unlisted stays reachable by direct URL; private never leaves the
 * owner. Expired public capsules stay listed as an archive entry but never
 * expose content — the status filter makes that discoverable.
 */
export function isDiscoverable(
  capsule: Pick<Capsule, 'ownerId' | 'visibility' | 'unlockAt' | 'expiresAt'>,
  _viewerId: string | null,
  _now: number,
): boolean {
  return capsule.visibility === 'public'
}

export type CapsuleAccess =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | { kind: 'locked'; capsule: CapsuleSummary; status: CapsuleStatus }
  | { kind: 'expired'; capsule: CapsuleSummary; status: CapsuleStatus }
  | { kind: 'open'; capsule: Capsule; status: 'open' }

/**
 * The single gate that UI code uses. For locked and expired capsules the
 * returned object contains a *summary* only — pages, blocks and media ids are
 * structurally absent, so they cannot leak into the DOM, search or devtools
 * React tree.
 */
export function resolveCapsuleAccess(
  capsule: Capsule | undefined | null,
  viewerId: string | null,
  now: number,
): CapsuleAccess {
  if (!capsule) return { kind: 'not_found' }
  const summary = summarize(capsule)
  if (!canViewCapsule(capsule, viewerId)) {
    // Deliberately returns no metadata at all: a private capsule's title must
    // not leak through a guessed direct URL.
    return { kind: 'forbidden' }
  }
  const status = computeStatus(capsule, now)
  if (status === 'locked') return { kind: 'locked', capsule: summary, status }
  if (status === 'expired') return { kind: 'expired', capsule: summary, status }
  return { kind: 'open', capsule, status: 'open' }
}

export function isOwner(capsule: Pick<Capsule, 'ownerId'>, viewerId: string | null): boolean {
  return Boolean(viewerId) && capsule.ownerId === viewerId
}

export function canFollow(
  target: Pick<User, 'id'>,
  viewerId: string | null,
): boolean {
  if (!viewerId) return false
  return target.id !== viewerId
}

/** Owners may edit only unsealed drafts; sealed capsules are immutable. */
export function canEditCapsule(capsule: Pick<Capsule, 'sealedAt'>, viewerId: string | null): boolean {
  return Boolean(viewerId) && capsule.sealedAt === null
}

export function profileVisibleCapsules(
  capsules: Capsule[],
  profileUserId: string,
  viewerId: string | null,
  _now: number,
): CapsuleSummary[] {
  return capsules
    .filter((capsule) => capsule.ownerId === profileUserId)
    .filter((capsule) => {
      if (viewerId && viewerId === profileUserId) return true
      return canViewCapsule(capsule, viewerId)
    })
    .map(summarize)
}
