import type { ReactNode } from 'react'
import type { CapsuleStatus } from '../../domain/types'
import { STATUS_LABELS } from '../../domain/labels'

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'violet' | 'amber' | 'cyan' | 'rose' | 'mint' | 'danger'
  className?: string
}) {
  return <span className={`badge badge--${tone} ${className ?? ''}`}>{children}</span>
}

export function StatusBadge({ status, compact }: { status: CapsuleStatus; compact?: boolean }) {
  const label = STATUS_LABELS[status]
  return (
    <span className={`status status--${status}`} title={label.en}>
      <span className="status__dot" aria-hidden="true" />
      <span>{status === 'locked' ? (compact ? 'ผนึก' : 'ผนึกอยู่') : label.th}</span>
    </span>
  )
}

export function Tag({ children, to }: { children: ReactNode; to?: string }) {
  if (to) {
    return (
      <a className="tag" href={to}>
        #{children}
      </a>
    )
  }
  return <span className="tag">#{children}</span>
}
