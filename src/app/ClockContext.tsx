import { createContext, useContext } from 'react'
import { systemClock, type Clock } from '../domain/clock'
import { useNow } from '../lib/hooks'

/**
 * The app clock is exposed through its own context so presentational
 * components (like Countdown) can follow Time Travel without depending on the
 * whole app store. Outside the provider it falls back to the real system clock,
 * which also keeps component tests simple.
 */
export const ClockContext = createContext<Clock>(systemClock)

export function useClock(): Clock {
  return useContext(ClockContext)
}

/** Re-renders on an interval and returns the current (possibly simulated) time. */
export function useClockNow(intervalMs = 1000): number {
  const clock = useClock()
  useNow(intervalMs)
  return clock.now()
}
