import { Link, useParams } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useServiceQuery } from '../../lib/useService'
import { useDocumentTitle } from '../../lib/hooks'
import { computeStatus } from '../../domain/clock'
import { formatDate } from '../../domain/time'
import { StatusBadge } from '../../components/ui/Badge'
import { Countdown } from '../../components/ui/Countdown'
import { ButtonLink } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { ErrorState, PageLoader } from '../../components/ui/Feedback'
import { NotFoundPage } from '../about/NotFoundPage'

export function SeriesPage() {
  const { seriesId = '' } = useParams()
  const { user, clock } = useApp()
  const now = clock.now()
  const { data, loading, error, reload } = useServiceQuery(
    (svc) => svc.getSeries(seriesId, user?.id ?? null),
    [seriesId, user?.id],
  )
  useDocumentTitle(data?.series.title ?? 'ซีรีส์')

  if (loading) {
    return (
      <div className="shell section">
        <PageLoader label="กำลังเปิดซีรีส์…" />
      </div>
    )
  }
  if (error) {
    return (
      <div className="shell section">
        <ErrorState message={error} retry={reload} />
      </div>
    )
  }
  if (!data) {
    return <NotFoundPage title="ไม่พบซีรีส์นี้" description="ซีรีส์อาจถูกลบไปแล้ว หรือคุณไม่มีสิทธิ์เข้าถึง" />
  }

  const isOwner = Boolean(user && user.id === data.series.ownerId)
  const openCount = data.episodes.filter((episode) => computeStatus(episode, now) === 'open').length

  return (
    <div className="page-enter">
      <div className="shell">
        <div className={`capsule-hero theme-${data.series.theme}`}>
          <div className="row gap-2 wrap">
            <span className="badge badge--violet">ซีรีส์</span>
            <span className="badge">{data.episodes.length} ตอน</span>
            <span className="badge badge--mint">เปิดแล้ว {openCount}</span>
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 1.4rem + 2.4vw, 3rem)', marginBlock: '0.7rem 0.5rem' }}>
            {data.series.title}
          </h1>
          <p className="capsule-hero__teaser">{data.series.description}</p>
          <p className="row gap-2 " style={{ marginTop: '0.9rem', color: 'var(--text-muted)' }}>
            <Icon name="user" size={15} />
            <Link to={`/u/${data.owner?.handle ?? ''}`}>{data.owner?.displayName ?? 'ผู้สร้าง'}</Link>
            <span className="tiny dim">· สร้างเมื่อ {formatDate(data.series.createdAt)}</span>
          </p>
          {isOwner ? (
            <div className="row gap-3 wrap" style={{ marginTop: '1.1rem' }}>
              <ButtonLink to={`/create?series=${data.series.id}`} variant="soft" size="sm" iconLeft={<Icon name="plus" size={15} />}>
                เพิ่มตอนใหม่ในซีรีส์นี้
              </ButtonLink>
              <span className="tiny dim">แคปซูลที่ผนึกแล้วจะไม่ถูกแก้ไข — เพิ่มได้เฉพาะตอนใหม่</span>
            </div>
          ) : null}
        </div>

        <section className="section section--tight" style={{ paddingBottom: '3.5rem' }}>
          <div className="section-head">
            <div>
              <h2>ตอนทั้งหมด</h2>
              <p>เรียงตามลำดับเวลาเปิด — ตอนที่ยังผนึกอยู่จะแสดงเฉพาะคำโปรย</p>
            </div>
          </div>

          {data.episodes.length === 0 ? (
            <div className="empty-state">
              <h3>ซีรีส์นี้ยังไม่มีตอน</h3>
              <p>ผนึกแคปซูลแรกโดยเลือกซีรีส์นี้ในขั้นตอนตั้งค่า</p>
              {isOwner ? (
                <ButtonLink to={`/create?series=${data.series.id}`} size="sm">
                  เพิ่มตอนแรก
                </ButtonLink>
              ) : null}
            </div>
          ) : (
            <ol className="series-episodes">
              {data.episodes.map((episode) => {
                const status = computeStatus(episode, now)
                return (
                  <li key={episode.id}>
                    <Link to={`/capsule/${episode.id}`} className="series-episode">
                      <span className="series-episode__num" aria-hidden="true">
                        {String(episode.episode ?? 0).padStart(2, '0')}
                      </span>
                      <span className="series-episode__body">
                        <span className="series-episode__title">{episode.title}</span>
                        <span className="series-episode__teaser">{episode.teaser}</span>
                        <span className="series-episode__meta tiny dim">
                          กำหนดเปิด {formatDate(episode.unlockAt)}
                          {episode.expiresAt ? ` · สิ้นสุด ${formatDate(episode.expiresAt)}` : ''}
                        </span>
                      </span>
                      <span className="series-episode__side">
                        <StatusBadge status={status} compact />
                        {status === 'locked' ? <Countdown target={episode.unlockAt} compact /> : null}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}
