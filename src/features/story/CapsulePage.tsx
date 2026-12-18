import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useClockNow } from '../../app/ClockContext'
import { useServiceQuery } from '../../lib/useService'
import { useDocumentTitle } from '../../lib/hooks'
import type { Capsule, CapsuleSummary } from '../../domain/types'
import { computeStatus } from '../../domain/clock'
import {
  CATEGORY_LABELS,
  MOOD_LABELS,
  STATUS_LABELS,
  THEME_LABELS,
  VESSEL_LABELS,
  summarize,
} from '../../domain/labels'
import { formatDate, formatDateTime } from '../../domain/time'
import type { ReactionSummary } from '../../services/capsules'
import { VesselStage } from '../../visuals/VesselStage'
import { AlbumViewer } from '../../components/capsule/AlbumViewer'
import { ReactionBar } from '../../components/capsule/ReactionBar'
import { ShareButton } from '../../components/capsule/ShareButton'
import { Countdown } from '../../components/ui/Countdown'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { ErrorState, PageLoader } from '../../components/ui/Feedback'
import { NotFoundPage } from '../about/NotFoundPage'

type Ritual = 'sealed' | 'opening' | 'story'

export function CapsulePage() {
  const { capsuleId = '' } = useParams()
  const { user, clock, toast, refresh, motionEnabled, preferences } = useApp()
  const now = useClockNow(1000)
  const accessQuery = useServiceQuery(
    (svc) => svc.getAccess(capsuleId, user?.id ?? null),
    [capsuleId, user?.id],
  )
  const access = accessQuery.data
  const [ritual, setRitual] = useState<Ritual>('sealed')
  const [openSignal, setOpenSignal] = useState(0)
  const autoReloaded = useRef(false)

  const summary: CapsuleSummary | null =
    access && access.kind === 'open'
      ? summarize(access.capsule)
      : access && 'capsule' in access
        ? access.capsule
        : null

  const title = summary?.title ?? 'แคปซูล'
  useDocumentTitle(title)

  const liveStatus = summary ? computeStatus(summary, now) : null
  const ownerQuery = useServiceQuery(
    async (svc) => (summary ? svc.getUser(summary.ownerId) : undefined),
    [summary?.ownerId],
  )
  const owner = ownerQuery.data ?? undefined
  const isOwner = Boolean(user && summary && user.id === summary.ownerId)

  const seriesQuery = useServiceQuery(
    async (svc) => (summary?.seriesId ? svc.getSeries(summary.seriesId, user?.id ?? null) : null),
    [summary?.seriesId, user?.id],
  )
  const series = seriesQuery.data

  const reactions = useServiceQuery(
    (svc) => (summary ? svc.reactionSummary(summary.id, user?.id ?? null) : Promise.resolve(null)),
    [summary?.id, user?.id],
  )

  // The clock can cross the unlock line while the page is open: pull the full
  // capsule as soon as that happens (once), so it becomes readable live.
  useEffect(() => {
    if (access?.kind === 'locked' && liveStatus === 'open' && !autoReloaded.current) {
      autoReloaded.current = true
      accessQuery.reload()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [access?.kind, liveStatus])

  useEffect(() => {
    setRitual('sealed')
    autoReloaded.current = false
  }, [capsuleId])

  if (accessQuery.loading) {
    return (
      <div className="shell section">
        <PageLoader label="กำลังตรวจสอบเวลาของแคปซูลนี้…" />
      </div>
    )
  }

  if (accessQuery.error) {
    return (
      <div className="shell section">
        <ErrorState message={accessQuery.error} retry={accessQuery.reload} />
      </div>
    )
  }

  if (!access || access.kind === 'not_found') {
    return <NotFoundPage title="ไม่พบแคปซูลนี้" description="ลิงก์อาจไม่ถูกต้อง หรือแคปซูลถูกลบออกจากเครื่องนี้แล้ว" />
  }

  if (access.kind === 'forbidden') {
    return (
      <div className="shell section">
        <div className="empty-state" role="alert">
          <div className="empty-state__icon" aria-hidden="true">
            <Icon name="seal" size={30} />
          </div>
          <h1 style={{ fontSize: 'var(--text-2xl)' }}>แคปซูลนี้เป็นส่วนตัว</h1>
          <p>
            เจ้าของตั้งค่าไว้ให้เห็นเฉพาะตัวเอง — ต้นแบบนี้คำนวณสิทธิ์จาก IndexedDB ในเครื่อง
            จึงไม่ได้กันคนที่เข้าถึงเบราว์เซอร์นี้ได้โดยตรง
          </p>
          <Link to="/explore" className="btn btn--soft btn--md">
            กลับไปหน้าสำรวจ
          </Link>
        </div>
      </div>
    )
  }

  const effectiveExpired = access.kind === 'expired' || liveStatus === 'expired'
  // Re-derive readability from the live clock: moving time backwards must lock
  // the page again even if the initial fetch returned an open capsule.
  const canRead = access.kind === 'open' && liveStatus === 'open'
  const capsule = access.kind === 'open' ? access.capsule : null

  if (canRead && capsule) {
    return (
      <OpenCapsule
        capsule={capsule}
        owner={owner}
        series={series}
        reactions={reactions.data ?? null}
        ritual={ritual}
        openSignal={openSignal}
        devMode={preferences.devMode}
        isOwner={isOwner}
        now={now}
        onStartOpening={() => {
          if (!motionEnabled) {
            setRitual('story')
            return
          }
          setRitual('opening')
          setOpenSignal((value) => value + 1)
        }}
        onOpened={() => {
          setRitual('story')
          toast({ title: 'แคปซูลเปิดแล้ว', description: 'เลื่อนลงเพื่ออ่านเรื่องราว', tone: 'success' })
        }}
        onReactionChanged={() => reactions.reload()}
      />
    )
  }

  return (
    <SealedCapsule
      summary={summary!}
      status={effectiveExpired ? 'expired' : 'locked'}
      owner={owner}
      series={series}
      now={now}
      isOwner={isOwner}
      devMode={preferences.devMode}
      onPreviewUnlock={() => {
        if (!summary) return
        const target = summary.unlockAt
        clock.setPreview(target - clock.now() + 1500)
        refresh()
        toast({
          title: 'เปิดโหมดตัวอย่างแล้ว',
          description: 'PREVIEW UNLOCK ทำงานในหน่วยความจำเท่านั้น — ข้อมูลไม่ถูกแก้ไข และจะหายเมื่อโหลดใหม่',
          tone: 'warn',
        })
      }}
    />
  )
}

function CapsuleHero({
  summary,
  owner,
  status,
  now,
  openSignal = 0,
  onOpened,
  children,
}: {
  summary: CapsuleSummary
  owner?: import('../../domain/types').User
  status: 'locked' | 'open' | 'expired'
  now: number
  openSignal?: number
  onOpened?: () => void
  children?: React.ReactNode
}) {
  return (
    <section className={`capsule-hero theme-${summary.theme}`}>
      <div className="shell">
        <div className="capsule-hero__grid">
          <div className="capsule-hero__copy">
            <div className="row gap-2 wrap">
              <StatusBadge status={status} />
              <span className="badge badge--violet">{CATEGORY_LABELS[summary.category].th}</span>
              <span className="badge">{MOOD_LABELS[summary.mood].th}</span>
              {summary.visibility !== 'public' ? (
                <span className="badge badge--amber">
                  {summary.visibility === 'private' ? 'ส่วนตัว' : 'ไม่ระบุในหน้าค้นพบ'}
                </span>
              ) : null}
            </div>
            <h1>{summary.title}</h1>
            <p className="capsule-hero__teaser">{summary.teaser}</p>
            <div className="row gap-3 wrap" style={{ marginTop: '1rem' }}>
              <Link to={`/u/${owner?.handle ?? ''}`} className="row gap-2 small" style={{ color: 'var(--text-muted)' }}>
                <Icon name="user" size={15} /> {owner?.displayName ?? 'ผู้สร้าง'}
              </Link>
              <span className="tiny dim">·</span>
              <span className="tiny dim">{VESSEL_LABELS[summary.vessel].th}</span>
              <span className="tiny dim">·</span>
              <span className="tiny dim">ธีม{THEME_LABELS[summary.theme].th}</span>
            </div>
            <div className="capsule-meta">
              {summary.tags.map((tag) => (
                <Link key={tag} to={`/explore?tag=${encodeURIComponent(tag)}`} className="tag">
                  #{tag}
                </Link>
              ))}
            </div>
            <dl className="capsule-dates">
              <div>
                <dt>ผนึกเมื่อ</dt>
                <dd>{summary.sealedAt ? formatDate(summary.sealedAt) : 'ยังไม่ผนึก'}</dd>
              </div>
              <div>
                <dt>กำหนดเปิด</dt>
                <dd>{formatDateTime(summary.unlockAt)}</dd>
              </div>
              <div>
                <dt>สถานะล่าสุด</dt>
                <dd>{STATUS_LABELS[computeStatus(summary, now)].th}</dd>
              </div>
              {summary.expiresAt ? (
                <div>
                  <dt>สิ้นสุดหน้าต่าง</dt>
                  <dd>{formatDateTime(summary.expiresAt)}</dd>
                </div>
              ) : null}
            </dl>
            {children}
          </div>
          <div>
            <VesselStage
              vessel={summary.vessel}
              theme={summary.theme}
              size="detail"
              openSignal={openSignal}
              onOpened={onOpened}
            />
          </div>
        </div>
      </div>
    </section>
  )
}

function SealedCapsule({
  summary,
  status,
  owner,
  series,
  now,
  isOwner,
  devMode,
  onPreviewUnlock,
}: {
  summary: CapsuleSummary
  status: 'locked' | 'expired'
  owner?: import('../../domain/types').User
  series: import('../../services/capsules').SeriesView | null
  now: number
  isOwner: boolean
  devMode: boolean
  onPreviewUnlock: () => void
}) {
  const locked = status === 'locked'
  return (
    <div className="page-enter">
      <CapsuleHero summary={summary} owner={owner} status={status} now={now}>
        <div className="sealed-panel" style={{ marginTop: '1.4rem' }}>
          <span className="sealed-panel__label">
            <Icon name={locked ? 'seal' : 'archive'} size={18} />
            {locked ? 'เนื้อหาทั้งหมดยังถูกผนึกอยู่' : 'หน้าต่างการเปิดของแคปซูลนี้ปิดแล้ว'}
          </span>
          {locked ? (
            <>
              <Countdown target={summary.unlockAt} />
              <p className="sealed-panel__note">
                จะเปิดในวันที่ {formatDateTime(summary.unlockAt)} — ไม่มีรหัสผ่าน ไม่มีคำใบ้
                และไม่มีใครเปิดก่อนเวลาได้ เนื้อหาจะไม่ถูกส่งไปยังเบราว์เซอร์จนถึงวินาทีนั้น
              </p>
            </>
          ) : (
            <p className="sealed-panel__note">
              แคปซูลนี้เปิดให้อ่านในช่วง {summary.sealedAt ? formatDate(summary.sealedAt) : '—'} ถึง{' '}
              {summary.expiresAt ? formatDateTime(summary.expiresAt) : '—'} ตอนนี้เลยกำหนดแล้ว
              ข้อมูลยังอยู่ในเครื่องและไม่ถูกลบอัตโนมัติ แต่จะไม่แสดงเนื้อหาอีก
            </p>
          )}
          <div className="row gap-3 wrap">
            {locked && isOwner && devMode ? (
              <Button
                variant="soft"
                size="sm"
                onClick={onPreviewUnlock}
                iconLeft={<Icon name="eye" size={16} />}
              >
                ดูตัวอย่างการเปิด (Dev Mode)
              </Button>
            ) : null}
            <ShareButton capsuleTitle={summary.title} />
          </div>
          {locked && isOwner ? (
            <p className="sealed-panel__note">
              คุณคือเจ้าของ — หลังผนึกแล้วเนื้อหาและค่าของแคปซูลแก้ไขไม่ได้ตามกฎของผลิตภัณฑ์
              {devMode
                ? ' และคุณเปิด Dev Mode อยู่ จึงใช้ตัวอย่างการเปิดได้โดยไม่แก้ข้อมูล'
                : ' เปิด Dev Mode ในหน้าตั้งค่าหากต้องการตรวจตัวอย่างการเปิด'}
            </p>
          ) : null}
        </div>
        {series ? (
          <div style={{ marginTop: '1.2rem' }}>
            <Link to={`/series/${series.series.id}`} className="series-nav__item">
              <span>อยู่ในซีรีส์</span>
              <strong>
                {series.series.title} · ตอนที่ {summary.episode ?? '—'}
              </strong>
            </Link>
          </div>
        ) : null}
      </CapsuleHero>
    </div>
  )
}

function OpenCapsule({
  capsule,
  owner,
  series,
  reactions,
  ritual,
  openSignal,
  devMode,
  isOwner,
  now,
  onStartOpening,
  onOpened,
  onReactionChanged,
}: {
  capsule: Capsule
  owner?: import('../../domain/types').User
  series: import('../../services/capsules').SeriesView | null
  reactions: ReactionSummary | null
  ritual: Ritual
  openSignal: number
  devMode: boolean
  isOwner: boolean
  now: number
  onStartOpening: () => void
  onOpened: () => void
  onReactionChanged: () => void
}) {
  const summary = summarize(capsule)
  const episodes = series?.episodes ?? []
  const index = episodes.findIndex((episode) => episode.id === capsule.id)
  const previous = index > 0 ? episodes[index - 1] : null
  const next = index >= 0 && index < episodes.length - 1 ? episodes[index + 1] : null

  return (
    <div className="page-enter">
      <CapsuleHero
        summary={summary}
        owner={owner}
        status="open"
        now={now}
        openSignal={openSignal}
        onOpened={onOpened}
      >
        <p className="tiny dim" style={{ marginTop: '1rem' }}>
          {capsule.expiresAt
            ? `เปิดให้อ่านถึง ${formatDateTime(capsule.expiresAt)}`
            : 'เปิดให้อ่านแล้วโดยไม่มีวันสิ้นสุด'}
        </p>
        {isOwner ? (
          <p className="sealed-panel__note" style={{ marginTop: '0.6rem' }}>
            {devMode ? 'Dev Mode เปิดอยู่ · ' : ''}แคปซูลนี้ผนึกแล้วและแก้ไขไม่ได้ — สร้างตอนใหม่ในซีรีส์เดิมได้ถ้าต้องการเล่าต่อ
          </p>
        ) : null}
      </CapsuleHero>

      <div className="shell story">
        {ritual !== 'story' ? (
          <section className="open-cta" aria-live="polite">
            {ritual === 'sealed' ? (
              <>
                <h2>ถึงเวลาของแคปซูลนี้แล้ว</h2>
                <p>
                  ผนึกไว้ {(capsule.sealedAt ? formatDate(capsule.sealedAt) : '—')} และรอมาจนถึงวันนี้
                  — เปิดอ่านได้แล้ว
                </p>
                <Button
                  size="lg"
                  onClick={() => {
                    onStartOpening()
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  iconLeft={<Icon name="unlock" size={18} />}
                >
                  เปิดแคปซูล
                </Button>
                <p className="tiny dim">เสียงบรรยากาศไม่เล่นอัตโนมัติ — เปิดได้จากปุ่มลำโพงด้านบน</p>
              </>
            ) : (
              <>
                <h2>กำลังคลายผนึก…</h2>
                <p>แสงจากภาชนะกำลังเปิดออก</p>
                <div className="opening-bar" aria-hidden="true">
                  <span />
                </div>
                <Button variant="ghost" size="sm" onClick={onOpened}>
                  ข้ามแอนิเมชัน
                </Button>
                <p className="tiny dim">กำลังดูภาชนะที่ด้านบนของหน้า</p>
              </>
            )}
          </section>
        ) : (
          <>
            <div className="story__head">
              <div>
                <h2>เรื่องราวในแคปซูล</h2>
                <p className="small dim">
                  {capsule.pages.length} หน้า · {summary.blockCount} บล็อก
                </p>
              </div>
              <ShareButton capsuleTitle={capsule.title} />
            </div>
            <AlbumViewer capsule={capsule} />

            <div className="story-engage">
              <div className="stack gap-2">
                <span className="tiny dim">รู้สึกอย่างไรกับเรื่องนี้</span>
                {reactions ? (
                  <ReactionBar
                    capsuleId={capsule.id}
                    summary={reactions}
                    onChanged={() => onReactionChanged()}
                  />
                ) : (
                  <span className="small dim">เข้าสู่ระบบเพื่อกดรีแอ็กชัน</span>
                )}
              </div>
              <span className="row gap-3 wrap small dim">
                <span className="row gap-1">
                  <Icon name="heart" size={14} /> {reactions?.total ?? 0} รีแอ็กชัน
                </span>
                <span className="row gap-1">
                  <Icon name="calendar" size={14} /> เปิดเมื่อ {formatDate(capsule.unlockAt)}
                </span>
              </span>
            </div>

            {series ? (
              <section style={{ marginTop: '1.6rem' }}>
                <div className="section-head">
                  <div>
                    <h2>ตอนอื่นในซีรีส์</h2>
                    <p>{series.series.title}</p>
                  </div>
                  <Link to={`/series/${series.series.id}`} className="section-link">
                    ดูทั้งซีรีส์ <Icon name="arrow-right" size={15} />
                  </Link>
                </div>
                <div className="series-nav">
                  {previous ? (
                    <Link to={`/capsule/${previous.id}`} className="series-nav__item">
                      <span>ตอนก่อนหน้า</span>
                      <strong>
                        {previous.episode ? `ตอนที่ ${previous.episode} · ` : ''}
                        {previous.title}
                      </strong>
                    </Link>
                  ) : null}
                  {next ? (
                    <Link to={`/capsule/${next.id}`} className="series-nav__item">
                      <span>ตอนถัดไป</span>
                      <strong>
                        {next.episode ? `ตอนที่ ${next.episode} · ` : ''}
                        {next.title}
                      </strong>
                    </Link>
                  ) : null}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
