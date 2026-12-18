import type { CapsuleStatus } from './types'

/**
 * The clock is the single source of truth for every locked/open/expired
 * decision. Status is always DERIVED from time — never stored as a mutable
 * flag — so moving the clock backwards re-locks a capsule automatically.
 */
export interface Clock {
  now(): number
}

export const systemClock: Clock = {
  now: () => Date.now(),
}

/** Deterministic clock used by unit tests and by the "preview unlock" dev tool. */
export function manualClock(start: number): Clock & { set(value: number): void } {
  let current = start
  return {
    now: () => current,
    set(value: number) {
      current = value
    },
  }
}

export interface StatusInput {
  unlockAt: number
  expiresAt?: number
}

export function computeStatus(capsule: StatusInput, now: number): CapsuleStatus {
  // An expired capsule stays expired even if the clock is before unlockAt
  // (only possible with corrupt data); validation forbids expiresAt <= unlockAt.
  if (typeof capsule.expiresAt === 'number' && now >= capsule.expiresAt) {
    return 'expired'
  }
  if (now < capsule.unlockAt) {
    return 'locked'
  }
  return 'open'
}

export function isOpen(capsule: StatusInput, now: number): boolean {
  return computeStatus(capsule, now) === 'open'
}

export function msUntilUnlock(capsule: StatusInput, now: number): number {
  return Math.max(0, capsule.unlockAt - now)
}

export function msUntilExpiry(capsule: StatusInput, now: number): number | null {
  if (typeof capsule.expiresAt !== 'number') return null
  return Math.max(0, capsule.expiresAt - now)
}

/** Which state an observer may read. Locked/expired content is never returned. */
export type ContentGate = 'locked' | 'expired' | 'readable'

export function contentGate(capsule: StatusInput, now: number): ContentGate {
  const status = computeStatus(capsule, now)
  if (status === 'open') return 'readable'
  return status
}
