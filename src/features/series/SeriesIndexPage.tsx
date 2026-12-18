import { Link } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useServiceQuery } from '../../lib/useService'
import { useDocumentTitle } from '../../lib/hooks'
import { computeStatus } from '../../domain/clock'
import { THEME_LABELS, VESSEL_LABELS } from '../../domain/labels'
import { Icon } from '../../components/ui/Icon'
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/Feedback'

export function SeriesIndexPage() {
  useDocumentTitle('ซีรีส์')
  const { user, clock } = useApp()
  const now = clock.now()
  const { data, loading, error, reload } = useServiceQuery(
    (svc) => svc.listSeries(user?.id ?? null),
    [user?.id],
  )

  return (
    <div className="page-enter">
      <div className="shell">
        <div className="page-head">
          <div>
            <h1>ซีรีส์ของความทรงจำ</h1>
            <p>
              เรื่องราวที่ถูกเล่าต่อกันเป็นตอน แต่ละตอนผนึกแยกกันและเปิดตามเวลาของตัวเอง
              — เพิ่มตอนใหม่ได้โดยไม่แตะแคปซูลที่ผนึกแล้ว
            </p>
          </div>
        </div>

        {error ? (
          <ErrorState message={error} retry={reload} />
        ) : loading ? (
          <PageLoader label="กำลังรวบรวมซีรีส์…" />
        ) : !data || data.length === 0 ? (
          <EmptyState
            icon={<Icon name="layers" size={28} />}
            title="ยังไม่มีซีรีส์"
            description="ซีรีส์จะเกิดขึ้นเมื่อคุณสร้างแคปซูลหลายตอนที่เล่าเรื่องเดียวกัน"
          />
        ) : (
          <div className="series-rail" style={{ paddingBottom: '3rem' }}>
            {data.map((entry) => {
              const openCount = entry.episodes.filter(
                (episode) => computeStatus(episode, now) === 'open',
              ).length
              const nextEpisode = entry.episodes
                .filter((episode) => computeStatus(episode, now) === 'locked')
                .sort((a, b) => a.unlockAt - b.unlockAt)[0]
              return (
                <Link
                  key={entry.series.id}
                  to={`/series/${entry.series.id}`}
                  className={`series-card theme-${entry.series.theme}`}
                >
                  <span className="series-card__count">
                    {VESSEL_LABELS[entry.series.vessel].th} · {THEME_LABELS[entry.series.theme].th}
                  </span>
                  <h2 className="series-card__title">{entry.series.title}</h2>
                  <p>{entry.series.description}</p>
                  <span className="series-card__meta tiny dim">
                    {entry.owner?.displayName ?? 'ผู้สร้าง'} · {entry.episodes.length} ตอน · เปิดแล้ว{' '}
                    {openCount}
                    {nextEpisode ? ' · ยังมีตอนที่รอเปิด' : ''}
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
