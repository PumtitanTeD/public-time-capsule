import { describe, expect, it } from 'vitest'
import { computeStatus, contentGate, manualClock, msUntilExpiry, msUntilUnlock } from '../domain/clock'
import { addCalendarYears, DAY, formatBytes, maxSealWindowEnd, MINUTE } from '../domain/time'
import { countdownSegments, formatCountdown, splitCountdown } from '../domain/countdown'
import { NOW, makeCapsule } from '../tests/fixtures'

describe('lifecycle status boundaries', () => {
  const unlockAt = NOW
  const expiresAt = NOW + 30 * DAY

  it('is locked 1ms before unlock', () => {
    expect(computeStatus({ unlockAt, expiresAt }, unlockAt - 1)).toBe('locked')
  })

  it('is open exactly at unlock', () => {
    expect(computeStatus({ unlockAt, expiresAt }, unlockAt)).toBe('open')
  })

  it('is open 1ms before expiry', () => {
    expect(computeStatus({ unlockAt, expiresAt }, expiresAt - 1)).toBe('open')
  })

  it('is expired exactly at expiry', () => {
    expect(computeStatus({ unlockAt, expiresAt }, expiresAt)).toBe('expired')
  })

  it('is open indefinitely without an expiry', () => {
    expect(computeStatus({ unlockAt }, unlockAt + 500 * DAY)).toBe('open')
  })

  it('never lets a corrupt expiry re-open a capsule', () => {
    expect(computeStatus({ unlockAt: NOW + 10 * DAY, expiresAt: NOW }, NOW + 11 * DAY)).toBe(
      'expired',
    )
  })

  it('maps content gates without exposing a fourth state', () => {
    expect(contentGate({ unlockAt, expiresAt }, unlockAt - 1)).toBe('locked')
    expect(contentGate({ unlockAt, expiresAt }, expiresAt)).toBe('expired')
    expect(contentGate({ unlockAt, expiresAt }, unlockAt + MINUTE)).toBe('readable')
    expect(contentGate({ unlockAt, expiresAt }, expiresAt - 1)).toBe('readable')
  })

  it('computes remaining time and clamps at zero', () => {
    expect(msUntilUnlock({ unlockAt }, unlockAt - 5000)).toBe(5000)
    expect(msUntilUnlock({ unlockAt }, unlockAt + 5000)).toBe(0)
    expect(msUntilExpiry({ unlockAt, expiresAt }, expiresAt - 1000)).toBe(1000)
    expect(msUntilExpiry({ unlockAt }, NOW)).toBeNull()
  })

  it('manual clock lets tests move time without touching data', () => {
    const clock = manualClock(NOW)
    expect(clock.now()).toBe(NOW)
    clock.set(NOW + 1000)
    expect(clock.now()).toBe(NOW + 1000)
  })
})

describe('calendar arithmetic', () => {
  it('keeps 29 February when the target year is also a leap year', () => {
    const start = Date.UTC(2024, 1, 29, 12, 0, 0) // 29 Feb 2024
    const date = new Date(addCalendarYears(start, 100))
    expect(date.getUTCFullYear()).toBe(2124) // 2124 is a leap year
    expect(date.getUTCMonth()).toBe(1)
    expect(date.getUTCDate()).toBe(29)
  })

  it('rolls 29 February onto 1 March in a non-leap year', () => {
    const start = Date.UTC(2024, 1, 29, 12, 0, 0)
    const date = new Date(addCalendarYears(start, 1))
    expect(date.getUTCFullYear()).toBe(2025)
    expect(date.getUTCMonth()).toBe(2)
    expect(date.getUTCDate()).toBe(1)
  })

  it('keeps a normal date stable when adding a century', () => {
    const start = Date.UTC(2000, 0, 15, 0, 0, 0)
    const date = new Date(addCalendarYears(start, 100))
    expect(date.getUTCFullYear()).toBe(2100)
    expect(date.getUTCMonth()).toBe(0)
    expect(date.getUTCDate()).toBe(15)
  })

  it('caps the seal window at 100 calendar years from creation', () => {
    const created = Date.UTC(2026, 10, 29, 0, 0, 0)
    expect(maxSealWindowEnd(created)).toBe(addCalendarYears(created, 100))
    expect(maxSealWindowEnd(created)).toBeGreaterThan(created + 99 * 365 * DAY)
  })

  it('formats byte sizes for media', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
  })
})

describe('countdown display', () => {
  it('splits a long duration into years/months/days', () => {
    const parts = splitCountdown(400 * DAY)
    expect(parts.years).toBe(1)
    expect(parts.months).toBe(1)
    expect(parts.days).toBeGreaterThanOrEqual(4)
    expect(parts.totalDays).toBe(400)
  })

  it('shows a clock for short durations', () => {
    expect(formatCountdown(3 * DAY + 4 * 3600_000 + 3 * MINUTE + 2000)).toBe('3 วัน 04:03:02')
    expect(formatCountdown(9_000)).toBe('00:00:09')
  })

  it('marks zero and negative durations as ready', () => {
    expect(formatCountdown(0)).toBe('พร้อมเปิด')
    expect(formatCountdown(-500)).toBe('พร้อมเปิด')
    expect(countdownSegments(-1)).toEqual([])
  })

  it('renders year-scale segments instead of raw days', () => {
    const segments = countdownSegments(addCalendarYears(NOW, 100) - NOW)
    expect(segments[0]?.label).toBe('ปี')
    expect(Number(segments[0]?.value)).toBeGreaterThanOrEqual(99)
  })

  it('never shows more than 100 years for a capped capsule', () => {
    const capsule = makeCapsule({ createdAt: NOW, unlockAt: addCalendarYears(NOW, 100) })
    const remaining = capsule.unlockAt - NOW
    expect(remaining / (365.2425 * DAY)).toBeLessThanOrEqual(100.01)
  })
})
