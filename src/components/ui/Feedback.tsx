import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon'

export function Spinner({ label = 'กำลังโหลด' }: { label?: string }) {
  return (
    <span className="spinner" role="status" aria-label={label}>
      <span className="spinner__ring" aria-hidden="true" />
    </span>
  )
}

export function PageLoader({ label = 'กำลังเปิดห้องเก็บความทรงจำ…' }: { label?: string }) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <div className="page-loader__orb" aria-hidden="true" />
      <p>{label}</p>
      <div className="page-loader__bar" aria-hidden="true">
        <span />
      </div>
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <div className="skeleton-card__media skeleton" />
      <div className="skeleton-card__line skeleton" style={{ width: '70%' }} />
      <div className="skeleton-card__line skeleton" style={{ width: '92%' }} />
      <div className="skeleton-card__line skeleton" style={{ width: '40%' }} />
    </div>
  )
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="card-grid" aria-busy="true" aria-label="กำลังโหลดแคปซูล">
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="empty-state">
      {icon ? (
        <div className="empty-state__icon" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function ErrorState({
  title = 'มีอะไรผิดปกติ',
  message,
  retry,
  backTo = '/',
}: {
  title?: string
  message: string
  retry?: () => void
  backTo?: string
}) {
  return (
    <div className="empty-state empty-state--error" role="alert">
      <div className="empty-state__icon" aria-hidden="true">
        <Icon name="alert" size={28} />
      </div>
      <h3>{title}</h3>
      <p>{message}</p>
      <div className="row gap-3 wrap">
        {retry ? (
          <button type="button" className="btn btn--soft btn--md" onClick={retry}>
            ลองอีกครั้ง
          </button>
        ) : null}
        <Link to={backTo} className="btn btn--ghost btn--md">
          กลับหน้าแรก
        </Link>
      </div>
    </div>
  )
}
