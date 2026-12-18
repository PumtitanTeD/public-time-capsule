import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useServiceQuery } from '../../lib/useService'
import { useDocumentTitle } from '../../lib/hooks'
import { groupByYear } from '../../domain/browse'
import { computeStatus } from '../../domain/clock'
import { CATEGORY_LABELS } from '../../domain/labels'
import { formatDate } from '../../domain/time'
import { StatusBadge } from '../../components/ui/Badge'
import { Countdown } from '../../components/ui/Countdown'
import { Icon } from '../../components/ui/Icon'
import { CardGridSkeleton, EmptyState, ErrorState } from '../../components/ui/Feedback'

export function TimelinePage() {
  useDocumentTitle('ไทม์ไลน์')
  const { user, clock } = useApp()
  const now = clock.now()
  const [params, setParams] = useSearchParams()
  const selectedYear = params.get('year') ?? 'all'
  const [expandedYear, setExpandedYear] = useState<string | null>(null)

  const { data, loading, error, reload } = useServiceQuery(
    (svc) => svc.listDiscoverable(user?.id ?? null),
    [user?.id],
  )

  const owners = useServiceQuery(
    async (svc) => svc.getUsersByIds((data ?? []).map((capsule) => capsule.ownerId)),
    [data?.map((capsule) => capsule.ownerId).join(',')],
  )

  const groups = useMemo(() => groupByYear(data ?? []), [data])
  const visibleGroups = selectedYear === 'all' ? groups : groups.filter((group) => String(group.year) === selectedYear)
  const currentYear = new Date(now).getFullYear()

  return (
    <div className="page-enter">
      <div className="shell">
        <div className="page-head">
          <div>
            <h1>ไทม์ไลน์ของความทรงจำ</h1>
            <p>
              เดินทางไปตามปีที่แคปซูลจะเปิด — จากปีนี้ไปจนถึงศตวรรษหน้า
              ทุกจุดในเส้นเวลาคือเรื่องราวที่รอเวลาของมันอยู่
            </p>
          </div>
          <p className="stat-line">
            <span>
              <b>{groups.length}</b> ปีที่มีแคปซูล
            </span>
            <span>
              ปีนี้ <b>{currentYear}</b>
            </span>
          </p>
        </div>

        {error ? (
          <ErrorState message={error} retry={reload} />
        ) : loading ? (
          <CardGridSkeleton count={4} />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={<Icon name="calendar" size={28} />}
            title="ยังไม่มีแคปซูลสาธารณะในไทม์ไลน์"
            description="เมื่อมีคนผนึกแคปซูลใหม่ ปีของมันจะปรากฏบนเส้นเวลานี้"
          />
        ) : (
          <>
            <div className="timeline__years" role="group" aria-label="เลือกปี">
              <button
                type="button"
                className="year-chip"
                aria-pressed={selectedYear === 'all'}
                onClick={() => {
                  const next = new URLSearchParams(params)
                  next.delete('year')
                  setParams(next, { replace: true })
                }}
              >
                ทุกปี
              </button>
              {groups.map((group) => (
                <button
                  key={group.year}
                  type="button"
                  className="year-chip"
                  aria-pressed={selectedYear === String(group.year)}
                  onClick={() => {
                    const next = new URLSearchParams(params)
                    next.set('year', String(group.year))
                    setParams(next, { replace: true })
                  }}
                >
                  {group.year}
                  {group.year === currentYear ? ' · ปีนี้' : ''}
                </button>
              ))}
            </div>

            <div className="timeline">
              {visibleGroups.map((group) => {
                const key = String(group.year)
                const isExpanded = selectedYear !== 'all' || expandedYear === key || group.year === currentYear
                const shown = isExpanded ? group.capsules : group.capsules.slice(0, 3)
                return (
                  <section className="year-group" key={key} aria-labelledby={`year-${key}`}>
                    <div className="year-group__label">
                      <h2 id={`year-${key}`}>{group.year}</h2>
                      <span>
                        {group.capsules.length} แคปซูล
                        {group.year === currentYear ? ' · ปีนี้' : ''}
                      </span>
                    </div>
                    <div className="timeline-list">
                      {shown.map((capsule) => {
                        const status = computeStatus(capsule, now)
                        return (
                          <Link key={capsule.id} to={`/capsule/${capsule.id}`} className="timeline-item">
                            <span className="timeline-item__date">{formatDate(capsule.unlockAt)}</span>
                            <span>
                              <span className="timeline-item__title">{capsule.title}</span>
                              <span className="timeline-item__meta">
                                {owners.data?.get(capsule.ownerId)?.displayName ?? 'ผู้สร้าง'} ·{' '}
                                {CATEGORY_LABELS[capsule.category].th}
                                {capsule.seriesId ? ' · อยู่ในซีรีส์' : ''}
                              </span>
                            </span>
                            <span className="row gap-3">
                              {status === 'locked' ? (
                                <Countdown target={capsule.unlockAt} compact />
                              ) : null}
                              <StatusBadge status={status} compact />
                            </span>
                          </Link>
                        )
                      })}
                      {!isExpanded && group.capsules.length > 3 ? (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => setExpandedYear(key)}
                        >
                          ดูอีก {group.capsules.length - 3} แคปซูลในปีนี้
                          <Icon name="chevron-down" size={15} />
                        </button>
                      ) : null}
                    </div>
                  </section>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
