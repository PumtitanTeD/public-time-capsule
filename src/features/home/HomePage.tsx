import { Link } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useServiceQuery } from '../../lib/useService'
import type { CapsuleSummary, Series } from '../../domain/types'
import { computeStatus } from '../../domain/clock'
import { formatDate } from '../../domain/time'
import { CATEGORY_LABELS } from '../../domain/labels'
import { VesselStage } from '../../visuals/VesselStage'
import { CapsuleCard } from '../../components/capsule/CapsuleCard'
import { ButtonLink } from '../../components/ui/Button'
import { Countdown } from '../../components/ui/Countdown'
import { StatusBadge } from '../../components/ui/Badge'
import { Icon } from '../../components/ui/Icon'
import { CardGridSkeleton, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { useDocumentTitle } from '../../lib/hooks'

export function HomePage() {
  useDocumentTitle(null)
  const { user, clock } = useApp()
  const now = clock.now()
  const { data, loading, error } = useServiceQuery(
    (svc) => svc.getHomeData(user?.id ?? null),
    [user?.id],
  )

  const ownerIds = [
    ...(data?.upcoming ?? []).map((capsule) => capsule.ownerId),
    ...(data?.recentlyOpened ?? []).map((capsule) => capsule.ownerId),
    ...(data?.series ?? []).map((series) => series.owner?.id),
  ].filter((id): id is string => Boolean(id))

  const owners = useServiceQuery(
    async (svc) => svc.getUsersByIds(ownerIds),
    [ownerIds.join(',')],
  )

  if (error) {
    return (
      <div className="shell section">
        <ErrorState message={error} retry={() => window.location.reload()} />
      </div>
    )
  }

  const nearest = data?.upcoming[0]
  const stats = data?.stats
  const seriesCards = (data?.series ?? []).filter((entry) => entry.episodes.length > 0).slice(0, 3)

  return (
    <div className="page-enter">
      <section className="hero">
        <div className="shell hero__grid">
          <div className="hero__copy">
            <h1 className="hero__title">
              ฝากความทรงจำ
              <span className="hero__title-line">ไว้กับเวลา</span>
            </h1>
            <p className="hero__lede">
              เลือกภาชนะสักใบ ผนึกเรื่องราวของคุณ แล้วปล่อยให้มันรออยู่ใต้ท้องฟ้าสาธารณะ
              จนถึงวันที่คุณกำหนดไว้ — ไม่มีรหัสผ่าน ไม่มีเงื่อนไขซ้อน มีเพียงเวลาเท่านั้น
              ที่ตัดสินว่าวันไหนความทรงจำจะได้กลับมา
            </p>
            <div className="hero__actions">
              <ButtonLink to="/explore" size="lg" iconRight={<Icon name="arrow-right" size={18} />}>
                สำรวจแคปซูล
              </ButtonLink>
              <ButtonLink to="/create" variant="outline" size="lg" iconLeft={<Icon name="seal" size={17} />}>
                ผนึกแคปซูลแรก
              </ButtonLink>
            </div>
            <p className="stat-line hero__stats">
              <span>
                <b>{stats?.capsules ?? '—'}</b> แคปซูลสาธารณะ
              </span>
              <span>
                <b>{stats?.creators ?? '—'}</b> ผู้สร้าง
              </span>
              <span>
                ไกลสุด <b>{stats?.yearsAhead ?? 100} ปี</b>
              </span>
            </p>
            <p className="hero__local">
              <Icon name="shield" size={15} />
              ต้นแบบท้องถิ่น 100% — ข้อมูลอยู่ในเบราว์เซอร์นี้ ไม่มีคลาวด์ ไม่มีบัญชีออนไลน์
            </p>
          </div>

          <div className="hero__stage">
            <VesselStage vessel="celestial" theme="midnight-violet" size="hero" />
            {loading ? (
              <div className="hero__seal-card hero__seal-card--loading" aria-hidden="true" />
            ) : nearest ? (
              <Link to={`/capsule/${nearest.id}`} className="hero__seal-card">
                <span className="hero__seal-row">
                  <StatusBadge status={computeStatus(nearest, now)} compact />
                  <span className="tiny dim">{formatDate(nearest.unlockAt)}</span>
                </span>
                <span className="hero__seal-title">{nearest.title}</span>
                <span className="hero__seal-count">
                  <Countdown target={nearest.unlockAt} compact />
                </span>
                <span className="hero__seal-owner tiny dim">
                  {owners.data?.get(nearest.ownerId)?.displayName ?? 'ผู้สร้าง'} ·{' '}
                  {CATEGORY_LABELS[nearest.category].th}
                </span>
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <div className="section-head">
            <div>
              <h2>ใกล้ถึงวันเปิด</h2>
              <p>แคปซูลที่กำลังรอเวลา — เนื้อหายังถูกผนึกไว้จนถึงวินาทีที่กำหนด</p>
            </div>
            <Link to="/explore?status=locked&sort=soonest" className="section-link">
              ดูทั้งหมด <Icon name="arrow-right" size={15} />
            </Link>
          </div>

          {loading ? (
            <CardGridSkeleton count={3} />
          ) : data && data.upcoming.length > 0 ? (
            <>
              <FeatureCountdown capsule={nearest!} title={owners.data?.get(nearest!.ownerId)?.displayName} />
              <div className="card-grid" style={{ marginTop: '1.2rem' }}>
                {data.upcoming.slice(1, 4).map((capsule) => (
                  <CapsuleCard
                    key={capsule.id}
                    capsule={capsule}
                    owner={owners.data?.get(capsule.ownerId)}
                    now={now}
                  />
                ))}
              </div>
            </>
          ) : (
            <EmptyState
              icon={<Icon name="seal" size={28} />}
              title="ยังไม่มีแคปซูลที่รอเปิด"
              description="เมื่อมีใครผนึกแคปซูลใหม่ มันจะมาปรากฏตรงนี้พร้อมเวลานับถอยหลัง"
              action={
                <ButtonLink to="/create" variant="soft" size="sm">
                  ผนึกแคปซูลแรก
                </ButtonLink>
              }
            />
          )}
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell">
          <div className="section-head">
            <div>
              <h2>เพิ่งเปิดให้อ่าน</h2>
              <p>เรื่องราวที่เพิ่งผ่านพ้นเวลาผนึก และตอนนี้เปิดให้ทุกคนอ่านได้แล้ว</p>
            </div>
            <Link to="/explore?status=open&sort=newest" className="section-link">
              ดูทั้งหมด <Icon name="arrow-right" size={15} />
            </Link>
          </div>
          {loading ? (
            <CardGridSkeleton count={3} />
          ) : data && data.recentlyOpened.length > 0 ? (
            <div className="card-grid">
              {data.recentlyOpened.slice(0, 6).map((capsule) => (
                <CapsuleCard
                  key={capsule.id}
                  capsule={capsule}
                  owner={owners.data?.get(capsule.ownerId)}
                  now={now}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Icon name="unlock" size={28} />}
              title="ยังไม่มีแคปซูลที่เปิดแล้ว"
              description="ลองใช้เครื่องมือเวลาในหน้าตั้งค่าหากต้องการทดสอบสถานะเปิดก่อนเวลาจริง"
              action={
                <ButtonLink to="/settings" variant="soft" size="sm">
                  เปิดเครื่องมือทดสอบเวลา
                </ButtonLink>
              }
            />
          )}
        </div>
      </section>

      {seriesCards.length > 0 ? (
        <section className="section section--tight">
          <div className="shell">
            <div className="section-head">
              <div>
                <h2>ซีรีส์ที่กำลังเล่า</h2>
                <p>หลายแคปซูลที่เล่าเรื่องเดียวกัน ทยอยเปิดตามลำดับเวลา</p>
              </div>
              <Link to="/series" className="section-link">
                ดูทุกซีรีส์ <Icon name="arrow-right" size={15} />
              </Link>
            </div>
            <div className="series-rail">
              {seriesCards.map((entry) => (
                <SeriesRailCard key={entry.series.id} entry={entry} now={now} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section how">
        <div className="shell how__grid">
          <div className="how__intro">
            <h2>สามก้าวของการเก็บเวลา</h2>
            <p>
              ไม่มีขั้นตอนซับซ้อน ไม่มีรหัสลับ และไม่มีเงื่อนไขให้ครบคน
              เพราะแคปซูลที่ผนึกแล้วจะเปิดด้วย “เวลา” เท่านั้น
            </p>
            <Link to="/about" className="section-link">
              อ่านข้อจำกัดของต้นแบบนี้ <Icon name="arrow-right" size={15} />
            </Link>
          </div>
          <ol className="how__steps">
            <li>
              <span className="how__icon" aria-hidden="true">
                <Icon name="pencil" size={22} />
              </span>
              <div>
                <h3>เขียนและจัดหน้า</h3>
                <p>ใส่ข้อความ รูป เสียง วิดีโอ และไฟล์ จัดเป็นหลายหน้าได้ตามใจ</p>
              </div>
            </li>
            <li>
              <span className="how__icon" aria-hidden="true">
                <Icon name="seal" size={22} />
              </span>
              <div>
                <h3>ผนึกด้วยเวลา</h3>
                <p>เลือกวันเปิดเผยและวันสิ้นสุด ระบบจะล็อกเนื้อหาทั้งหมดทันทีที่ผนึก</p>
              </div>
            </li>
            <li>
              <span className="how__icon" aria-hidden="true">
                <Icon name="unlock" size={22} />
              </span>
              <div>
                <h3>เปิดเมื่อถึงเวลา</h3>
                <p>เมื่อนาฬิกาถึงกำหนด เนื้อหาจะปรากฏเป็นเรื่องราวที่อ่านได้ทั้งหน้า</p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="cta-band">
            <div className="cta-band__text">
              <h2>ทุกแคปซูลผนึกด้วยเวลาเท่านั้น</h2>
              <p>
                ไม่มีคิวอาร์โค้ด ไม่มีคำใบ้ และไม่มีใครปลดล็อกให้ก่อนเวลาได้
                ยกเว้นคุณที่เปิดเครื่องมือทดสอบในเครื่องนี้
              </p>
            </div>
            <div className="row gap-3 wrap">
              <ButtonLink to="/create" size="lg" iconRight={<Icon name="arrow-right" size={18} />}>
                เริ่มผนึกแคปซูล
              </ButtonLink>
              <ButtonLink to="/about" variant="ghost" size="lg">
                ข้อจำกัดความปลอดภัย
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function FeatureCountdown({ capsule, title }: { capsule: CapsuleSummary; title?: string }) {
  return (
    <Link to={`/capsule/${capsule.id}`} className={`feature-unlock theme-${capsule.theme}`}>
      <div className="feature-unlock__copy">
        <span className="row gap-2 wrap">
          <StatusBadge status="locked" />
          <span className="badge badge--violet">{CATEGORY_LABELS[capsule.category].th}</span>
        </span>
        <h3>{capsule.title}</h3>
        <p>{capsule.teaser}</p>
        <span className="tiny dim">
          ผนึกโดย {title ?? 'ผู้สร้าง'} · กำหนดเปิด {formatDate(capsule.unlockAt)}
        </span>
      </div>
      <div className="feature-unlock__timer">
        <span className="feature-unlock__label">อีก</span>
        <Countdown target={capsule.unlockAt} />
      </div>
      <span className="feature-unlock__arrow" aria-hidden="true">
        <Icon name="arrow-up-right" size={18} />
      </span>
    </Link>
  )
}

function SeriesRailCard({
  entry,
  now,
}: {
  entry: { series: Series; owner?: import('../../domain/types').User; episodes: CapsuleSummary[] }
  now: number
}) {
  const openCount = entry.episodes.filter((episode) => computeStatus(episode, now) === 'open').length
  return (
    <Link to={`/series/${entry.series.id}`} className={`series-card theme-${entry.series.theme}`}>
      <span className="series-card__count">{entry.episodes.length} ตอน</span>
      <h3>{entry.series.title}</h3>
      <p>{entry.series.description}</p>
      <span className="series-card__meta tiny dim">
        {entry.owner?.displayName} · เปิดแล้ว {openCount}/{entry.episodes.length}
      </span>
    </Link>
  )
}
