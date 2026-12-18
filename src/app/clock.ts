import type { Clock } from '../domain/clock'
import { CLOCK_STORAGE_KEY } from '../repositories/db'

/**
 * The one clock used by the whole app.
 *
 * - `offsetMs` is a persisted Time-Travel offset (Settings → Dev Tools).
 * - `previewMs` is a session-only "Preview Unlock" shift for owners; it is never
 *   written anywhere and disappears on reload.
 *
 * No capsule data is ever mutated by moving this clock: status is derived.
 */
export class AppClock implements Clock {
  private offsetMs: number
  private previewMs = 0
  private readonly storage: Storage | undefined

  constructor(storage: Storage | undefined = safeStorage()) {
    this.storage = storage
    const raw = storage?.getItem(CLOCK_STORAGE_KEY)
    const parsed = raw ? Number(raw) : 0
    this.offsetMs = Number.isFinite(parsed) ? parsed : 0
  }

  now(): number {
    return Date.now() + this.offsetMs + this.previewMs
  }

  get offset(): number {
    return this.offsetMs
  }

  get preview(): number {
    return this.previewMs
  }

  get isSimulated(): boolean {
    return this.offsetMs !== 0
  }

  get isPreviewing(): boolean {
    return this.previewMs !== 0
  }

  setOffset(offsetMs: number): void {
    this.offsetMs = Math.trunc(offsetMs)
    if (!this.storage) return
    if (this.offsetMs === 0) this.storage.removeItem(CLOCK_STORAGE_KEY)
    else this.storage.setItem(CLOCK_STORAGE_KEY, String(this.offsetMs))
  }

  advanceBy(ms: number): void {
    this.setOffset(this.offsetMs + ms)
  }

  setPreview(ms: number | null): void {
    this.previewMs = ms ?? 0
  }

  reset(): void {
    this.setOffset(0)
    this.previewMs = 0
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}
