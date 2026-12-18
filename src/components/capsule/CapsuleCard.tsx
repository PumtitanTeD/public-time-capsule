import { Link } from 'react-router-dom'
import type { CapsuleSummary, User } from '../../domain/types'
import { computeStatus } from '../../domain/clock'
import { CATEGORY_LABELS, THEME_LABELS, VESSEL_LABELS } from '../../domain/labels'
import { formatDate } from '../../domain/time'
import { Avatar } from '../ui/Avatar'
import { StatusBadge } from '../ui/Badge'
import { Countdown } from '../ui/Countdown'
import { Icon } from '../ui/Icon'

export function CapsuleCard({
  capsule,
  owner,
  now,
}: {
  capsule: CapsuleSummary
  owner?: User
  now: number
}) {
  const status = computeStatus(capsule, now)
  const theme = THEME_LABELS[capsule.theme]
  const vessel = VESSEL_LABELS[capsule.vessel]
  const artClass =
    capsule.vessel === 'memory-box'
      ? 'vessel-art--memory-box'
      : capsule.vessel === 'sealed-letter'
        ? 'vessel-art--sealed-letter'
        : 'vessel-art--celestial'

  return (
    <article className={`capsule-card theme-${capsule.theme} ${status === 'open' ? 'is-open' : ''}`}>
      <div className="capsule-card__art" style={{ ['--accent' as string]: theme.swatch[0] }}>
        <div className={`vessel-art ${artClass}`} aria-hidden="true">
          <div className="vessel-art__ring" />
          <div className="vessel-art__orb" />
          <div className="vessel-art__ring vessel-art__ring--two" />
          {capsule.vessel === 'sealed-letter' ? <div className="vessel-art__wax" /> : null}
        </div>
        <div className="capsule-card__badges">
          <StatusBadge status={status} compact />
          <span className="badge badge--violet">{CATEGORY_LABELS[capsule.category].th}</span>
        </div>
      </div>
      <div className="capsule-card__body">
        <h3 className="capsule-card__title">{capsule.title}</h3>
        <p className="capsule-card__teaser">{capsule.teaser}</p>
        <div className="row wrap gap-2 tiny dim">
          <span className="row gap-1">
            <Icon name="orbit" size={13} /> {vessel.th}
          </span>
          <span aria-hidden="true">·</span>
          <span>{capsule.pageCount > 1 ? `${capsule.pageCount} หน้า` : '1 หน้า'}</span>
        </div>
        <div className="capsule-card__foot">
          <span className="capsule-card__owner">
            <Avatar user={owner} size={26} />
            <span>{owner?.displayName ?? 'ผู้สร้างนิรนาม'}</span>
          </span>
          {status === 'locked' ? (
            <span className="capsule-card__time">
              <Countdown target={capsule.unlockAt} compact />
            </span>
          ) : status === 'open' ? (
            <span className="capsule-card__time">
              <Icon name="unlock" size={14} /> {formatDate(capsule.unlockAt)}
            </span>
          ) : (
            <span className="capsule-card__time">
              <Icon name="archive" size={14} /> ปิดเมื่อ {formatDate(capsule.expiresAt ?? capsule.unlockAt)}
            </span>
          )}
        </div>
      </div>
      <Link
        to={`/capsule/${capsule.id}`}
        className="capsule-card__link"
        aria-label={`เปิดแคปซูล ${capsule.title}${status === 'locked' ? ' (ยังผนึกอยู่)' : ''}`}
      />
    </article>
  )
}
