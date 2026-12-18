import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { Countdown } from '../components/ui/Countdown'
import { NOW } from '../tests/fixtures'

describe('Countdown', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders zero-padded segments for short windows', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    render(<Countdown target={NOW + 65_000} />)
    expect(screen.getByRole('timer')).toHaveAttribute('aria-label', expect.stringContaining('เหลืออีก'))
    expect(screen.getByText('01')).toBeInTheDocument()
    expect(screen.getByText('05')).toBeInTheDocument()
  })

  it('counts down while mounted', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    render(<Countdown target={NOW + 4000} />)
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByText('02')).toBeInTheDocument()
  })

  it('shows the ready label once the target is reached', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    render(<Countdown target={NOW - 1} />)
    expect(screen.getByText('พร้อมเปิดแล้ว')).toBeInTheDocument()
  })

  it('shows year-scale units for far-future capsules', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    render(<Countdown target={NOW + 50 * 365.2425 * 24 * 3600 * 1000} />)
    expect(screen.getByText('ปี')).toBeInTheDocument()
  })
})
