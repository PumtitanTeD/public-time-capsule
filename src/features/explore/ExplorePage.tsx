import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useServiceQuery } from '../../lib/useService'
import { useDocumentTitle } from '../../lib/hooks'
import { CATEGORIES, MOODS, type Category, type Mood } from '../../domain/types'
import { CATEGORY_LABELS, MOOD_LABELS } from '../../domain/labels'
import {
  collectTags,
  DEFAULT_FILTERS,
  filterCapsules,
  type FeedSort,
  type FeedStatusFilter,
} from '../../domain/browse'
import { CapsuleCard } from '../../components/capsule/CapsuleCard'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { CardGridSkeleton, EmptyState, ErrorState } from '../../components/ui/Feedback'

const STATUS_OPTIONS: { value: FeedStatusFilter; label: string }[] = [
  { value: 'all', label: 'ทุกสถานะ' },
  { value: 'locked', label: 'ผนึกอยู่' },
  { value: 'open', label: 'เปิดแล้ว' },
  { value: 'expired', label: 'ปิดหน้าต่างแล้ว' },
]

const SORT_OPTIONS: { value: FeedSort; label: string }[] = [
  { value: 'soonest', label: 'ใกล้เปิดก่อน' },
  { value: 'newest', label: 'สร้างล่าสุด' },
  { value: 'oldest', label: 'สร้างเก่าสุด' },
  { value: 'longest-wait', label: 'รอนานที่สุด' },
]

export function ExplorePage() {
  useDocumentTitle('สำรวจแคปซูล')
  const { user, clock } = useApp()
  const now = clock.now()
  const [params, setParams] = useSearchParams()

  const query = params.get('q') ?? ''
  const category: Category | 'all' = (params.get('category') as Category | null) ?? 'all'
  const mood: Mood | 'all' = (params.get('mood') as Mood | null) ?? 'all'
  const tag = params.get('tag') ?? 'all'
  const status = (params.get('status') as FeedStatusFilter | null) ?? 'all'
  const sort = (params.get('sort') as FeedSort | null) ?? 'soonest'

  const { data, loading, error, reload } = useServiceQuery(
    (svc) => svc.listDiscoverable(user?.id ?? null),
    [user?.id],
  )

  const owners = useServiceQuery(
    async (svc) => svc.getUsersByIds((data ?? []).map((capsule) => capsule.ownerId)),
    [data?.map((capsule) => capsule.ownerId).join(',')],
  )

  const tags = useMemo(() => collectTags(data ?? []), [data])

  const filters = useMemo(
    () => ({ ...DEFAULT_FILTERS, query, category, mood, tag, status, sort }),
    [query, category, mood, tag, status, sort],
  )
  const results = useMemo(() => filterCapsules(data ?? [], filters, now), [data, filters, now])

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (!value || value === 'all' || (key === 'sort' && value === 'soonest')) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const reset = () => setParams(new URLSearchParams(), { replace: true })
  const hasFilters =
    Boolean(query) || category !== 'all' || mood !== 'all' || tag !== 'all' || status !== 'all'

  return (
    <div className="page-enter">
      <div className="shell">
        <div className="page-head">
          <div>
            <h1>สำรวจแคปซูลสาธารณะ</h1>
            <p>
              ทุกแคปซูลที่เห็นที่นี่เป็นสาธารณะ — แต่เนื้อหาภายในยังผนึกอยู่จนถึงเวลาที่กำหนด
              คำโปรยและแท็กเท่านั้นที่เปิดให้อ่านล่วงหน้า
            </p>
          </div>
          <p className="stat-line">
            <span>
              พบ <b>{results.length}</b> จาก {data?.length ?? 0} แคปซูล
            </span>
          </p>
        </div>

        <div className="filter-bar">
          <div className="filter-bar__row">
            <div className="filter-search">
              <span className="filter-search__icon">
                <Icon name="search" size={18} />
              </span>
              <input
                className="input"
                type="search"
                value={query}
                placeholder="ค้นหาชื่อแคปซูล คำโปรย หรือแท็ก…"
                aria-label="ค้นหาแคปซูล"
                onChange={(event) => update('q', event.target.value)}
              />
            </div>
            <label className="visually-hidden-focusable" htmlFor="mood-filter">
              กรองตามอารมณ์
            </label>
            <select
              id="mood-filter"
              className="input select filter-select"
              value={mood}
              onChange={(event) => update('mood', event.target.value)}
            >
              <option value="all">ทุกอารมณ์</option>
              {MOODS.map((item) => (
                <option key={item} value={item}>
                  {MOOD_LABELS[item].th}
                </option>
              ))}
            </select>
            <label className="visually-hidden-focusable" htmlFor="tag-filter">
              กรองตามแท็ก
            </label>
            <select
              id="tag-filter"
              className="input select filter-select"
              value={tag}
              onChange={(event) => update('tag', event.target.value)}
            >
              <option value="all">ทุกแท็ก</option>
              {tags.map((item) => (
                <option key={item} value={item}>
                  #{item}
                </option>
              ))}
            </select>
            <label className="visually-hidden-focusable" htmlFor="status-filter">
              กรองตามสถานะ
            </label>
            <select
              id="status-filter"
              className="input select filter-select"
              value={status}
              onChange={(event) => update('status', event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <label className="visually-hidden-focusable" htmlFor="sort-filter">
              เรียงลำดับ
            </label>
            <select
              id="sort-filter"
              className="input select filter-select"
              value={sort}
              onChange={(event) => update('sort', event.target.value)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-bar__row">
            <div className="filter-chips" role="group" aria-label="หมวดความทรงจำ">
              <button
                type="button"
                className={`chip ${category === 'all' ? 'chip--active' : ''}`}
                aria-pressed={category === 'all'}
                onClick={() => update('category', 'all')}
              >
                ทั้งหมด
              </button>
              {CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${category === item ? 'chip--active' : ''}`}
                  aria-pressed={category === item}
                  onClick={() => update('category', item)}
                >
                  {CATEGORY_LABELS[item].th}
                </button>
              ))}
            </div>
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={reset} iconLeft={<Icon name="refresh" size={15} />}>
                ล้างตัวกรอง
              </Button>
            ) : null}
          </div>
        </div>

        {error ? (
          <ErrorState message={error} retry={reload} />
        ) : loading ? (
          <CardGridSkeleton count={6} />
        ) : results.length === 0 ? (
          <EmptyState
            icon={<Icon name="search" size={28} />}
            title="ไม่พบแคปซูลที่ตรงกับเงื่อนไข"
            description="ลองล้างตัวกรองหรือค้นหาด้วยคำอื่น — เนื้อหาที่ผนึกอยู่จะไม่ถูกค้นหาในทุกกรณี"
            action={
              <Button variant="soft" size="sm" onClick={reset}>
                ล้างตัวกรองทั้งหมด
              </Button>
            }
          />
        ) : (
          <div className="card-grid">
            {results.map((capsule) => (
              <CapsuleCard
                key={capsule.id}
                capsule={capsule}
                owner={owners.data?.get(capsule.ownerId)}
                now={now}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
