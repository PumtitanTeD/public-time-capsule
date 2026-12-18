import { DAY, HOUR, MINUTE, SECOND } from './time'

export interface CountdownParts {
  years: number
  months: number
  days: number
  hours: number
  minutes: number
  seconds: number
  totalDays: number
  totalHours: number
  totalMs: number
}

/**
 * Split a positive duration into human units.
 *
 * A "year" here is 365 days and a "month" 30 days — this is a *display*
 * approximation only. The authoritative unlock comparison is a plain epoch
 * millisecond compare in lifecycle.ts, so leap years can never shift the
 * actual unlock moment.
 */
export function splitCountdown(ms: number): CountdownParts {
  const totalMs = Math.max(0, Math.floor(ms))
  let rest = totalMs
  const years = Math.floor(rest / (365 * DAY))
  rest -= years * 365 * DAY
  const months = Math.floor(rest / (30 * DAY))
  rest -= months * 30 * DAY
  const days = Math.floor(rest / DAY)
  rest -= days * DAY
  const hours = Math.floor(rest / HOUR)
  rest -= hours * HOUR
  const minutes = Math.floor(rest / MINUTE)
  rest -= minutes * MINUTE
  const seconds = Math.floor(rest / SECOND)
  return {
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
    totalDays: Math.floor(totalMs / DAY),
    totalHours: Math.floor(totalMs / HOUR),
    totalMs,
  }
}

/** Compact Thai countdown: "3 ปี 12 วัน" / "12 วัน 04:03:02" / "00:00:09". */
export function formatCountdown(ms: number): string {
  const parts = splitCountdown(ms)
  if (parts.totalMs <= 0) return 'พร้อมเปิด'
  if (parts.years > 0) {
    return [parts.years > 0 ? `${parts.years} ปี` : '', parts.months > 0 ? `${parts.months} เดือน` : '']
      .filter(Boolean)
      .join(' ')
  }
  if (parts.days > 0) {
    return `${parts.days} วัน ${pad(parts.hours)}:${pad(parts.minutes)}:${pad(parts.seconds)}`
  }
  return `${pad(parts.hours)}:${pad(parts.minutes)}:${pad(parts.seconds)}`
}

/** Structured segments for the animated countdown display. */
export function countdownSegments(ms: number): { label: string; value: string }[] {
  const parts = splitCountdown(ms)
  if (parts.totalMs <= 0) return []
  if (parts.years > 0) {
    return [
      ...(parts.years > 0 ? [{ label: 'ปี', value: String(parts.years) }] : []),
      ...(parts.months > 0 ? [{ label: 'เดือน', value: String(parts.months) }] : []),
      ...(parts.days > 0 ? [{ label: 'วัน', value: String(parts.days) }] : []),
    ]
  }
  if (parts.days > 0) {
    return [
      { label: 'วัน', value: String(parts.days) },
      { label: 'ชั่วโมง', value: pad(parts.hours) },
      { label: 'นาที', value: pad(parts.minutes) },
      { label: 'วินาที', value: pad(parts.seconds) },
    ]
  }
  return [
    { label: 'ชั่วโมง', value: pad(parts.hours) },
    { label: 'นาที', value: pad(parts.minutes) },
    { label: 'วินาที', value: pad(parts.seconds) },
  ]
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}
