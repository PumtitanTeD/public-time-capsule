/** Calendar and formatting helpers. All timestamps are epoch milliseconds. */

export const SECOND = 1000
export const MINUTE = 60 * SECOND
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const dateFormatter = new Intl.DateTimeFormat('th-TH-u-ca-gregory-nu-latn', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('th-TH-u-ca-gregory-nu-latn', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const timeFormatter = new Intl.DateTimeFormat('th-TH-u-ca-gregory-nu-latn', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

/** Calendar-year arithmetic: Feb 29 + 1 year lands on Mar 1, per JS Date rules. */
export function addCalendarYears(timestamp: number, years: number): number {
  const date = new Date(timestamp)
  date.setFullYear(date.getFullYear() + years)
  return date.getTime()
}

export function yearsBetween(from: number, to: number): number {
  return (to - from) / (365.2425 * DAY)
}

/** The hard product ceiling: a capsule may unlock at most 100 calendar years out. */
export function maxSealWindowEnd(createdAt: number): number {
  return addCalendarYears(createdAt, 100)
}

export function formatDate(timestamp: number): string {
  return dateFormatter.format(new Date(timestamp))
}

export function formatDateTime(timestamp: number): string {
  return dateTimeFormatter.format(new Date(timestamp))
}

export function formatTime(timestamp: number): string {
  return timeFormatter.format(new Date(timestamp))
}

export function toIso(timestamp: number): string {
  return new Date(timestamp).toISOString()
}

export function fromIso(iso: string): number {
  const value = Date.parse(iso)
  if (Number.isNaN(value)) throw new Error(`Invalid ISO date: ${iso}`)
  return value
}

/** Local datetime-string for <input type="datetime-local"> (no timezone suffix). */
export function toLocalInputValue(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

export function fromLocalInputValue(value: string): number {
  const parsed = new Date(value)
  return parsed.getTime()
}

export function yearOf(timestamp: number): number {
  return new Date(timestamp).getFullYear()
}

export function monthKey(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
