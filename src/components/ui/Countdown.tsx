import { Fragment } from 'react'
import { countdownSegments, formatCountdown } from '../../domain/countdown'
import { useNow } from '../../lib/hooks'
import { useClock } from '../../app/ClockContext'

interface CountdownProps {
  target: number
  className?: string
  compact?: boolean
  /** Shown instead of a countdown when the target is in the past. */
  doneLabel?: string
}

/**
 * Live countdown to an epoch-ms moment. The digits are derived from the same
 * clock as the unlock engine, so the visual timer and the status gate can never
 * disagree. A screen reader receives one stable sentence rather than a stream
 * of changing numbers.
 */
export function Countdown({ target, className, compact = false, doneLabel = 'พร้อมเปิดแล้ว' }: CountdownProps) {
  const clock = useClock()
  useNow(1000)
  const remaining = target - clock.now()
  if (remaining <= 0) {
    return <span className={`countdown__done ${className ?? ''}`}>{doneLabel}</span>
  }
  const segments = countdownSegments(remaining)
  const label = `เหลืออีก ${formatCountdown(remaining)}`
  return (
    <div
      className={`countdown ${compact ? 'countdown--compact' : ''} ${className ?? ''}`}
      role="timer"
      aria-label={label}
    >
      {segments.map((segment, index) => (
        <Fragment key={`${segment.label}-${index}`}>
          <div className="countdown__unit">
            <span className="countdown__value">{segment.value}</span>
            <span className="countdown__label">{segment.label}</span>
          </div>
          {index < segments.length - 1 ? (
            <span className="countdown__sep" aria-hidden="true">
              :
            </span>
          ) : null}
        </Fragment>
      ))}
    </div>
  )
}

export function CountdownLine({ target }: { target: number }) {
  const clock = useClock()
  useNow(1000)
  const remaining = target - clock.now()
  return (
    <span className="countdown-line" role="timer" aria-label={`เหลืออีก ${formatCountdown(remaining)}`}>
      {remaining > 0 ? formatCountdown(remaining) : 'พร้อมเปิดแล้ว'}
    </span>
  )
}
