/** Stable-ish ids. crypto.randomUUID exists in all modern browsers and jsdom 21+. */
export function newId(prefix = 'id'): string {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}_${uuid.replace(/-/g, '').slice(0, 20)}`
}

export function followId(followerId: string, followingId: string): string {
  return `${followerId}:${followingId}`
}

export function reactionId(capsuleId: string, userId: string): string {
  return `${capsuleId}:${userId}`
}

/** Deterministic slug-ish handle check helper (validation lives in validation.ts). */
export function normalizeHandle(handle: string): string {
  return handle.trim().toLowerCase()
}

export function initialsOf(displayName: string): string {
  const trimmed = displayName.trim()
  if (!trimmed) return '?'
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join('')
  return `${Array.from(parts[0])[0] ?? ''}${Array.from(parts[1])[0] ?? ''}`
}
